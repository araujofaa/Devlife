import { prisma } from '../shared/database/prisma';
import { notificationService } from '../modules/notifications/service/notification.service';
import { pushService } from '../modules/notifications/service/push.service';
import { sendWhatsAppTemplate } from './whatsapp.service';

export async function checkUpcomingTasks() {
  console.log('[Reminder] Verificando tarefas, subtarefas, projetos e marcos vencendo...');
  const now = new Date();

  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      name: true,
      phone_number: true,
      reminder_offset_hours: true,
    },
  });

  for (const user of users) {
    const phoneNumber = user.phone_number;
    const cleanPhone = phoneNumber ? phoneNumber.replace(/\D/g, '') : null;
    
    const offsetHours = user.reminder_offset_hours || 24;
    const threshold = new Date(now.getTime() + offsetHours * 60 * 60 * 1000);

    // ============================================
    // 1. TAREFAS E SUBTAREFAS (Seu código original)
    // ============================================
    const tasks = await prisma.task.findMany({
      where: {
        user_id: user.id,
        due_date: { gte: now, lte: threshold },
        status: 'pending',
        reminder_sent: false,
      },
    });

    const subtasks = await prisma.subtask.findMany({
      where: {
        completed: false,
        due_date: { gte: now, lte: threshold },
        task: { user_id: user.id, deleted_at: null },
        reminder_sent: false,
      },
      include: { task: { select: { id: true, title: true } } },
    });

    // Notifica TAREFAS
    for (const task of tasks) {
      const dueDate = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      }).format(new Date(task.due_date!));

      const title = '📅 O prazo para concluir a tarefa vence em breve!';
      const messageText = `O prazo para concluir a tarefa "${task.title}" vence em ${dueDate}. Não se esqueça!`;
      
      await notificationService.create(user.id, title, messageText);
      
      try {
        await pushService.sendPushToUser(user.id, title, messageText, { taskId: task.id });
      } catch (pushError) {
        console.error(`[Reminder] Erro ao enviar push:`, pushError);
      }

      if (cleanPhone) {
        try {
          await sendWhatsAppTemplate({
            to: cleanPhone,
            templateName: 'lembrete_tarefa_vencendo',
            languageCode: 'pt_BR',
            parameters: [user.name, task.title, dueDate]
          });
        } catch (whatsappError) {
          console.error(`[Reminder] Erro ao enviar WhatsApp:`, whatsappError);
        }
      }

      await prisma.task.update({
        where: { id: task.id },
        data: { reminder_sent: true } as any,
      });
    }

    // Notifica SUBTAREFAS
    for (const subtask of subtasks) {
      const dueDate = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      }).format(new Date(subtask.due_date!));

      const title = '✅ Prazo para concluir subtarefa vence em breve!';
      const messageText = `O prazo para concluir a subtarefa "${subtask.title}" (da tarefa "${subtask.task.title}") vence em ${dueDate}.`;

      await notificationService.create(user.id, title, messageText);
      
      try {
        await pushService.sendPushToUser(user.id, title, messageText, { taskId: subtask.task.id });
      } catch (pushError) {
        console.error(`[Reminder] Erro ao enviar push:`, pushError);
      }

      if (cleanPhone) {
        try {
          await sendWhatsAppTemplate({
            to: cleanPhone,
            templateName: 'lembrete_tarefa_vencendo',
            languageCode: 'pt_BR',
            parameters: [user.name, subtask.title, dueDate]
          });
        } catch (whatsappError) {
          console.error(`[Reminder] Erro ao enviar WhatsApp:`, whatsappError);
        }
      }

      await prisma.subtask.update({
        where: { id: subtask.id },
        data: { reminder_sent: true } as any,
      });
    }

    // ============================================
    // 2. 🆕 PROJETOS (Prazos finais)
    // ============================================
    const projects = await prisma.project.findMany({
      where: {
        user_id: user.id,
        due_date: { gte: now, lte: threshold },
        status: 'active',
        deleted_at: null,
        reminder_sent: false,
      },
    });

    for (const project of projects) {
      const dueDate = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        day: '2-digit', month: '2-digit', year: 'numeric',
      }).format(new Date(project.due_date!));

      const title = '⏳ Prazo do Projeto Próximo';
      const messageText = `O projeto "${project.name}" tem prazo final previsto para ${dueDate}. Que tal revisar as tarefas pendentes?`;

      await notificationService.create(user.id, title, messageText);

      try {
        await pushService.sendPushToUser(user.id, title, messageText, { projectId: project.id });
      } catch (pushError) {
        console.error(`[Reminder] Erro ao enviar push:`, pushError);
      }

      if (cleanPhone) {
        try {
          // ⚠️ Lembre-se de criar este template no seu provedor de WhatsApp
          await sendWhatsAppTemplate({
            to: cleanPhone,
            templateName: 'lembrete_projeto_vencendo',
            languageCode: 'pt_BR',
            parameters: [user.name, project.name, dueDate]
          });
        } catch (whatsappError) {
          console.error(`[Reminder] Erro ao enviar WhatsApp:`, whatsappError);
        }
      }

      await prisma.project.update({
        where: { id: project.id },
        data: { reminder_sent: true } as any,
      });
    }

    // ============================================
    // 3. 🆕 MARCOS (Milestones)
    // ============================================
    const milestones = await prisma.milestone.findMany({
      where: {
        date: { gte: now, lte: threshold },
        reached: false,
        reminder_sent: false,
        project: {
          user_id: user.id,
          status: 'active',
          deleted_at: null,
        },
      },
      include: { project: { select: { id: true, name: true } } },
    });

    for (const milestone of milestones) {
      const dueDate = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        day: '2-digit', month: '2-digit', year: 'numeric',
      }).format(new Date(milestone.date));

      const title = '🚩 Marco do Projeto Próximo';
      const messageText = `O marco "${milestone.title}" do projeto "${milestone.project.name}" está previsto para ${dueDate}.`;

      await notificationService.create(user.id, title, messageText);

      try {
        await pushService.sendPushToUser(user.id, title, messageText, { projectId: milestone.project.id, milestoneId: milestone.id });
      } catch (pushError) {
        console.error(`[Reminder] Erro ao enviar push:`, pushError);
      }

      if (cleanPhone) {
        try {
          // ⚠️ Lembre-se de criar este template no seu provedor de WhatsApp
          await sendWhatsAppTemplate({
            to: cleanPhone,
            templateName: 'lembrete_marco_vencendo',
            languageCode: 'pt_BR',
            parameters: [user.name, milestone.title, milestone.project.name, dueDate]
          });
        } catch (whatsappError) {
          console.error(`[Reminder] Erro ao enviar WhatsApp:`, whatsappError);
        }
      }

      await prisma.milestone.update({
        where: { id: milestone.id },
        data: { reminder_sent: true } as any,
      });
    }
  }
}