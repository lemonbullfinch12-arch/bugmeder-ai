import "dotenv/config";
import express from "express";
import OpenAI from "openai";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const client = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

app.use(express.json({ limit: "50kb" }));
app.use(express.static(path.join(__dirname, "public")));

app.post("/fix", async (req, res) => {
  try {
    if (!client || !process.env.OPENAI_MODEL) {
      return res.status(503).json({
        error: "ИИ пока не настроен: добавь OPENAI_API_KEY и OPENAI_MODEL в переменные окружения сервера."
      });
    }
    const { error, os = "windows", area = "auto" } = req.body ?? {};
    if (typeof error !== "string" || !error.trim()) {
      return res.status(400).json({ error: "Вставь текст ошибки." });
    }
    if (error.length > 20000) {
      return res.status(413).json({ error: "Ошибка слишком длинная (максимум 20 000 символов)." });
    }

    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL,
      instructions: `Ты — эксперт технической поддержки и разработчик.
Проанализируй ошибку и ответь на русском языке.
ОС: ${String(os).slice(0, 40)}. Область: ${String(area).slice(0, 60)}.
Структура ответа:
1. Вероятная причина и насколько ты уверен.
2. Что проверить сначала.
3. Пошаговое исправление.
4. Готовые команды терминала именно для указанной ОС.
5. Если нужно изменить код — приведи полный исправленный фрагмент и укажи имя файла.
6. Как проверить, что ошибка устранена.
Не утверждай, что команды запускались или проблема уже исправлена.
Не предлагай удалять пользовательские данные, отключать антивирус/защиту,
запускать неизвестные скрипты или менять права без чёткого предупреждения.
Сначала отдавай предпочтение безопасным диагностическим командам.
Никогда не проси пользователя публиковать API-ключи, пароли или токены.`,
      input: error.trim()
    });

    res.json({ solution: response.output_text || "ИИ не вернул текстовый ответ." });
  } catch (err) {
    console.error("AI request failed:", err);
    res.status(500).json({
      error: "Ошибка обращения к ИИ. Проверь API-ключ, доступ к модели и баланс API."
    });
  }
});

const port = Number(process.env.PORT || 3000);
app.listen(port, "0.0.0.0", () => console.log(`BugMender AI открыт на порту ${port}`));
