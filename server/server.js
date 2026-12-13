// Підключаємо Express, модуль роботи зі шляхами та локальні дані
const express = require('express');
const path = require('path');
const works = require('./works.json');

const app = express();
// Порт береться зі змінної середовища (потрібно для хостингу), локально - 3000
const PORT = process.env.PORT || 3000;
// Корінь клієнтського проєкту (тека на рівень вище за server)
const clientDir = path.join(__dirname, '..');
// Не розкриваємо, що сервер працює на Express
app.disable('x-powered-by');

// Захисні заголовки для всіх відповідей: без вгадування типу вмісту, без фреймів, без передачі Referer
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
});

// GET /api/works - повертає весь список робіт у форматі JSON
app.get('/api/works', (req, res) => {
    res.json(works);
});

// GET /api/works/:id - одна робота за id або 404 з JSON-помилкою
// req.params.id завжди рядок, тому id у масиві теж перетворюємо на рядок
app.get('/api/works/:id', (req, res) => {
    const work = works.find((item) => String(item.id) === req.params.id);
    if (!work) {
        return res.status(404).json({ error: 'Роботу не знайдено' });
    }
    res.json(work);
});

// Роздача статичних файлів клієнта (стилі, скрипти, зображення)
app.use('/css', express.static(path.join(clientDir, 'css')));
app.use('/js', express.static(path.join(clientDir, 'js')));
app.use('/assets', express.static(path.join(clientDir, 'assets')));

// Головна сторінка сайту
app.get(['/', '/index.html'], (req, res) => {
    res.sendFile(path.join(clientDir, 'index.html'));
});

// Усі інші запити: єдина відповідь 404 у JSON (має бути після всіх маршрутів)
app.use((req, res) => {
    res.status(404).json({ error: 'Не знайдено' });
});

// Запуск сервера на порту 3000
app.listen(PORT, () => {
    console.log(`Сервер запущено на http://localhost:${PORT}`);
});
