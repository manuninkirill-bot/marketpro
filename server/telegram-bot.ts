const TELEGRAM_API = 'https://api.telegram.org/bot';

export async function setupTelegramBot() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.warn('TELEGRAM_BOT_TOKEN not set, bot disabled');
    return null;
  }

  const webhookUrl = `https://${process.env.REPLIT_DEV_DOMAIN || process.env.REPLIT_DOMAINS?.split(',')[0]}/api/telegram-webhook`;
  
  try {
    const setWebhookResponse = await fetch(`${TELEGRAM_API}${token}/setWebhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: webhookUrl })
    });
    const result = await setWebhookResponse.json();
    console.log('Telegram webhook set:', result);
    return token;
  } catch (error) {
    console.error('Failed to set Telegram webhook:', error);
    return null;
  }
}

export async function sendWelcomeMessage(chatId: number, token: string) {
  const webAppUrl = `https://${process.env.REPLIT_DEV_DOMAIN || process.env.REPLIT_DOMAINS?.split(',')[0]}`;
  
  const message = `🔥 Добро пожаловать в Pro Экип! 🔥
Тут ты найдёшь экипировку, которой можно доверять в любой ситуации:

🎒 Тактические сумки и рюкзаки
🔫 Снаряжение для скрытого ношения (CCW)
🪖 Аксессуары и органайзеры
💥 Лучшие бренды: Helikon-Tex, Eberlestock и др.

Мы поможем подобрать экип:
✔ для города
✔ для стрельбища
✔ для туризма и выездов
✔ для повседневного ношения (EDC)

👇 Выбирай, что нужно прямо сейчас:`;

  const keyboard = {
    inline_keyboard: [
      [{ text: '🛒 Каталог', web_app: { url: webAppUrl } }],
      [{ text: '🔥 Акции', callback_data: 'sales' }, { text: '🆕 Новинки', callback_data: 'new' }],
      [{ text: '💬 Поддержка', callback_data: 'support' }]
    ]
  };

  try {
    const response = await fetch(`${TELEGRAM_API}${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        reply_markup: keyboard
      })
    });
    const result = await response.json();
    console.log('Welcome message sent:', result.ok);
    return result;
  } catch (error) {
    console.error('Failed to send welcome message:', error);
    return null;
  }
}

export async function handleTelegramUpdate(update: any, token: string) {
  if (update.message?.text === '/start') {
    await sendWelcomeMessage(update.message.chat.id, token);
  }
  
  if (update.callback_query) {
    const callbackData = update.callback_query.data;
    const chatId = update.callback_query.message.chat.id;
    
    let responseText = '';
    switch (callbackData) {
      case 'sales':
        responseText = '🔥 Актуальные акции скоро появятся! Следите за обновлениями.';
        break;
      case 'new':
        responseText = '🆕 Новинки появляются каждую неделю! Проверяйте каталог.';
        break;
      case 'support':
        responseText = '💬 Напишите ваш вопрос, и мы ответим в ближайшее время!';
        break;
    }
    
    if (responseText) {
      await fetch(`${TELEGRAM_API}${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text: responseText })
      });
    }
    
    await fetch(`${TELEGRAM_API}${token}/answerCallbackQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ callback_query_id: update.callback_query.id })
    });
  }
}
