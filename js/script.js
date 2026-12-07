// Фреймворк: Vue 3 (CDN, без збірки) — обрано, бо шаблон компонента близький до звичайного HTML, не потрібні JSX і Babel

// Крок 3. Перевірка підключення файлу
console.log('script.js успішно підключений');

// Крок 2. Програмне видалення статичного прикладу (заглушки з Практикуму 2)
const placeholderCard = document.querySelector('#gallery .card') ||document.querySelector('.card--placeholder');
if (placeholderCard) {
  placeholderCard.remove();
  console.log('Статична картка-заглушка успішно видалена з DOM');
}

const API_URL = 'https://jsonplaceholder.typicode.com/photos?albumId=1';

const errorMessageElement = document.querySelector('#error-message');
const refreshButton = document.querySelector('#refresh-button');

const loadingMessage = document.querySelector('#loading-message');


// Крок 5 та 6. Обробка даних циклом та умовна класифікація
// Функція виводить роботи певної категорії та перевіряє, чи робота старша за 3 роки
function filterAndClassifyWorks(worksArray, targetCategory) {
  console.log(`--- Роботи у категорії "${targetCategory}" ---`);
  
  for (const work of worksArray) {
    if (work.category === targetCategory) {
      // Крок 6. Умова: визначення робіт, старших 3 років (відносно 2026 року)
      const age = 2026 - work.year;
      const ageLabel = age > 3 ? '(Старше 3 років)' : '(Актуальна робота)';
      
      console.log(`- ${work.title} (${work.year} рік) ${ageLabel}`);
    }
  }
}

// Крок 7. Стрілкова функція для перевірки актуальності роботи
// Повертає true, якщо роботі не більше 2 років (тобто year >= 2024)
const isRecent = (year) => (2026 - year) <= 2;

const projectsCountElement = document.querySelector('#projects-count');

// Перетворює об'єкт фото з API у формат, який очікує renderGallery
const mapPhotoToWork = photo => ({
    id: photo.id,
    title: photo.title,
    imageUrl: photo.thumbnailUrl,
    year: null,
    category: 'Фото з альбому',
    description: ''
});

// Ключ, під яким у localStorage зберігається масив робіт портфоліо
const STORAGE_KEY = 'portfolioWorks';

// Читає масив з localStorage; пошкоджений JSON не валить застосунок, а дає порожній список
function loadFromLocalStorage() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch (error) {
        console.error('Пошкоджені дані в localStorage:', error);
        return [];
    }
}

// Параметри бази IndexedDB: назва, версія та об'єктне сховище (keyPath: поле id)
const DB_NAME = 'PortfolioDB';
const DB_VERSION = 1;
const STORE_NAME = 'works';

// Посилання на відкриту базу даних (заповнюється під час запуску в init)
let db = null;

// Відкриває базу даних; при першому запуску створює сховище "works" з ключем id
function openDB() {
    return new Promise((resolve, reject) => {
        if (!window.indexedDB) {
            reject(new Error('IndexedDB не підтримується цим браузером'));
            return;
        }
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = () => {
            const database = request.result;
            if (!database.objectStoreNames.contains(STORE_NAME)) {
                database.createObjectStore(STORE_NAME, { keyPath: 'id' });
            }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

// Додає або оновлює одну роботу (put: якщо запис з таким id уже є, він перезаписується)
function addItem(item) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        // {...item}: IndexedDB не вміє клонувати реактивні об'єкти Vue, тому кладемо звичайну копію
        tx.objectStore(STORE_NAME).put({ ...item });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    });
}

// Оновлення запису виконується тим самим put за ключем id
const updateItem = addItem;

// Додає або оновлює одразу кілька робіт в одній транзакції
function addItems(items) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        items.forEach(item => store.put({ ...item }));
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    });
}

// Повертає масив усіх робіт зі сховища
function getAllItems() {
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const request = tx.objectStore(STORE_NAME).getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

// Видаляє роботу зі сховища за id
function deleteItem(id) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    });
}

// Одноразова міграція: якщо сховище IndexedDB порожнє, а в localStorage є дані, переносимо їх
// і ставимо прапорець migrated, щоб не повторювати перенесення при наступних запусках
async function migrateFromLocalStorage() {
    if (localStorage.getItem('migrated') === 'true') return;

    const storedWorks = await getAllItems();
    const oldWorks = loadFromLocalStorage();

    if (storedWorks.length === 0 && oldWorks.length > 0) {
        await addItems(oldWorks);
        console.log(`Міграція: перенесено ${oldWorks.length} робіт з localStorage в IndexedDB`);
    }
    localStorage.setItem('migrated', 'true');
    localStorage.removeItem(STORAGE_KEY);
}

// Стару функцію renderGallery() (ручний рендер через createElement/innerHTML з практикуму 7) видалено:
// її замінив компонент PortfolioItem разом із v-for у кореневому застосунку Vue.

// Компонент картки роботи: отримує дані через props, не звертається до глобальних змінних
const PortfolioItem = {
        props: ['id', 'title', 'year', 'category', 'thumbnailUrl', 'description'],
    emits: ['delete'],
    data () {
        return { expanded: false, imageFailed: false };
    },
    computed: {
        imageSrc() {
            return this.imageFailed ? 'assets/img/project1.jpg' : this.thumbnailUrl;        
    },
        isRecentWork() {
            return this.year !== null && (2026 - this.year) <= 2;
        },
        details() {
            return this.year
                ?`${this.year} рік • ${this.category}`
                : `Фото №${this.id} • ${this.category}`;
        },
        fullDescription() {
            if (this.description) return this.description;
            return this.year
                ? `Робота створена у ${this.year} році в категорії "${this.category}".`
                : `Фото №${this.id} з тестового альбому JSONPlaceholder (категорія: "${this.category}")`;
        }
    },

    methods: {
        onImageError() {
            this.imageFailed = true;
        }
    },
    template: `
    <article class="card" :class="{ recent: isRecentWork }" @click="expanded = !expanded">
        <img :src="imageSrc" :alt="title" @error="onImageError">
        <h3>{{ title }}</h3>
        <p>{{ details }}</p>
        <p v-if="expanded" class="card-details">{{ fullDescription }}</p>
                
        <button type="button" class="delete-button" @click.stop="$emit('delete', id)">Видалити</button>

    </article>
    `
};

const vm = Vue.createApp({
    components: { PortfolioItem },
    data() {
        return {
                        works: [
                { id: 101, title: 'Концепт веб-сайту галереї', year: 2026, category: 'Веб-дизайн', imageUrl: 'assets/img/project1.jpg', description: 'Концепція сайту онлайн-галереї з акцентом на роботи авторів.' },
                { id: 102, title: 'Фірмовий стиль кав\'ярні', year: 2024, category: 'Брендинг', imageUrl: 'assets/img/project2.jpg', description: 'Логотип, палітра та пакування для невеликої кав\'ярні.' },
                { id: 103, title: 'UI/UX дизайн мобільного застосунку', year: 2022, category: 'UI/UX', imageUrl: 'assets/img/project3.jpg', description: 'Прототип інтерфейсу мобільного застосунку та сценарії користувача.' },
                { id: 104, title: 'Редизайн сервісу доставки', year: 2025, category: 'Веб-дизайн', imageUrl: 'assets/img/project4.jpg', description: 'Оновлений дизайн сайту сервісу доставки їжі.' },
                { id: 105, title: 'Серія плакатів для фестивалю', year: 2021, category: 'Графічний дизайн', imageUrl: 'assets/img/project5.jpg', description: 'Серія афіш для музичного фестивалю просто неба.' }
            ],
            selectedCategory: 'all'
        };
    },
    computed: {
        visibleWorks() {
            return this.selectedCategory === 'all'
                ? this.works
                : this.works.filter(work => work.category === this.selectedCategory);
        }
    },
    methods: {
        // Видаляє роботу зі сховища й перечитує список; якщо база недоступна, прибирає її лише з екрана
        async removeWork(id) {
            try {
                await deleteItem(id);
                this.works = await getAllItems();
            } catch (error) {
                this.works = this.works.filter(work => work.id !== id);
                showStorageError(error);
            }
    },
        // Повертає затримку появи картки за її порядковим номером: перші 8 карток із кроком 0.05 с, для решти не більше 0.4 с
        appearDelay(index) {
            return `${Math.min(index, 30) * 0.05}s`;
        }
    },
    watch: {
        'works.length': {
            handler(count) {
                if (projectsCountElement) projectsCountElement.textContent = count;
            },
            immediate: true
        }
    },
        // Номер картки передається в appearDelay, а результат потрапляє на article.card як inline animation-delay (fallthrough-атрибут)
        template: `
         <portfolio-item v-for="(work, index) in visibleWorks" :key="work.id"
            :id="work.id" :title="work.title" :year="work.year"
            :category="work.category" :thumbnail-url="work.imageUrl"
            :description="work.description" :style="{ animationDelay: appearDelay(index) }"
            @delete="removeWork" />` 

}).mount('#gallery');=

console.log('---Перевірка актуальності робіт (стрілкова функція isRecent)---');
vm.works.forEach(work => {
    const recentStatus = isRecent(work.year) ? 'Актуальна роботa (<= 2 років)' : 'Архівна робота';
    console.log(`Проєкт "${work.title}" (${work.year} рік): ${recentStatus}`);
});

filterAndClassifyWorks(vm.works, 'Веб-дизайн');

// Перечитує список робіт зі сховища; Vue сам перемальовує галерею
async function refreshWorks() {
    vm.works = await getAllItems();
}

// Показує користувачу зрозуміле повідомлення про проблему зі сховищем
function showStorageError(error) {
    console.error('Помилка сховища даних:', error);
    if (errorMessageElement) {
        errorMessageElement.textContent = 'Сховище браузера недоступне: зміни не будуть збережені після перезавантаження сторінки.';
    }
}

// Запуск: відкриваємо базу, виконуємо міграцію, показуємо збережене або беремо дані з API
async function init() {
    try {
        db = await openDB();
        await migrateFromLocalStorage();
        const savedWorks = await getAllItems();
        if (savedWorks.length > 0) {
            await refreshWorks();
        } else {
            await addItems(vm.works);
            await loadData();
        }
    } catch (error) {
        // База недоступна: сайт працює без збереження, користувач бачить повідомлення
        await loadData();
        showStorageError(error);
    }
}

init();

// Слухач події на кнопку «Оновити дані»
if (refreshButton) {
    refreshButton.addEventListener('click', loadData);
}

/**
 * Запит до JSONPlaceholder (https://jsonplaceholder.typicode.com/photos?albumId=1) та обробка станів/помилок
 */
async function loadData() {

       // 1. Стан завантаження: блокуємо кнопку, показуємо індикатор, очищаємо помилки й стару галерею
    if (refreshButton) refreshButton.disabled = true;
    if (loadingMessage) loadingMessage.hidden = false;
    if (errorMessageElement) errorMessageElement.textContent = '';

    try {

        // 2. Виконання мережевого запиту за допомогою fetch та очікування відповіді
        const response = await fetch(API_URL);

        // 3. Перевірка HTTP-статусу відповіді (ручна обробка помилок на кшталт 404)
        if (!response.ok) {
            if (response.status === 404) {
                throw new Error('Помилка 404: альбом не знайдено');
            }
            throw new Error(`Сервер відповів кодом ${response.status}`);
        }

        // 4. Розбір тіла відповіді у формат JSON та виведення в консоль
        const data = await response.json();
        console.log('Отримані дані з API:', data);

        // Порожній масив означає, що альбому з таким id не існує
        if (data.length === 0) {
            throw new Error('Помилка 404: альбом не знайдено');
        }

        // Дані з API кладемо в реактивний стан - Vue сам перемалює галерею
        const knownIds = new Set(vm.works.map(work => work.id));
        const newWorks = data.map(mapPhotoToWork).filter(work => !knownIds.has(work.id));
        vm.works.push(...newWorks);
        if (db) {
            await addItems(newWorks);
            await refreshWorks();
        }

    } catch (error) {

        // 5. Обробка винятків (Network errors або згенеровані HTTP-помилки)
        let userMessage = 'Не вдалося завантажити дані. Будь ласка, спробуйте ще раз.';

        if (error.message === 'Помилка 404: альбом не знайдено') {
            userMessage = 'Альбом не знайдено. Перевірте URL або спробуйте інший альбом.';
        } else if (!navigator.onLine) {
            userMessage = 'Відсутнє підключення до інтернету. Список недоступний офлайн'
        }

        // Виведення повідомлення для користувача в DOM-елемент
        if (errorMessageElement) {
            errorMessageElement.textContent = userMessage;
        }

        // Дублювання детальної технічної помилки в консоль для розробника
        console.error('Помилка при завантаженні даних:', error);
        } finally {

        // 6. Гарантоване вимкнення індикатора завантаження
        if (loadingMessage) loadingMessage.hidden = true;
        if (refreshButton) {
            refreshButton.disabled = false;
        }
    }
}

// Обробник події submit: додає новий проєкт до масиву та оновлює галерею без перезавантаження сторінки
const form = document.querySelector('#project-form');

form.addEventListener('submit', (event) => {

    event.preventDefault();

    const titleInput = document.querySelector('#title-input').value.trim();
    const yearInput = Number(document.querySelector('#year-input').value.trim());
    const categoryInput = document.querySelector('#category-select').value;
    const descriptionInput = document.querySelector('#description-input').value.trim();

    //База доступних картинок за категоріями
    const categoryImages = {
        'Веб-дизайн': ['assets/img/project1.jpg', 'assets/img/project4.jpg', 'assets/img/project12.jpg'],
        'Брендинг': ['assets/img/project2.jpg', 'assets/img/project7.jpg', 'assets/img/project13.jpg'],
        'UI/UX': ['assets/img/project3.jpg', 'assets/img/project8.jpg', 'assets/img/project11.jpg'],
        'Графічний дизайн': ['assets/img/project5.jpg', 'assets/img/project9.jpg', 'assets/img/project15.jpg'],
        'Фотографія': ['assets/img/project6.jpg', 'assets/img/project10.jpg', 'assets/img/project14.jpg'] 
    };

    // Вибираємо масив картинки для обраної категорії
    const availableImages = categoryImages[categoryInput] || ['assets/img/project1.jpg'];

    // Рахуємо, скільки робіт цієї ж категорії вже є в масиві, щоб брати картинки по черзі
    const categoryWorkCount = vm.works.filter(work => work.category === categoryInput).length;

    // Послідовно вибираємо наступну картинку з масиву категорії (по колу)
    const nextImage = availableImages[categoryWorkCount % availableImages.length];

    const newProject = {
        id: Date.now(),
        title: titleInput,
        year: yearInput,
        category: categoryInput,
        imageUrl: nextImage,
        description: descriptionInput
    };

    // Нова робота одразу зберігається в IndexedDB, а список оновлюється зі сховища
    addItem(newProject)
        .then(refreshWorks)
        .catch(error => {
            vm.works.push(newProject);
            showStorageError(error);
        });
    
    form.reset();

});

// Обробник події input: перевіряє валідність введеного року (запобігає введенню року з майбутнього)
const yearField = document.querySelector('#year-input');

if (yearField) {
    yearField.addEventListener('input', () => {
        const currentYear = new Date().getFullYear();
        const enteredYear = Number(yearField.value);

        if (enteredYear > currentYear) {
            yearField.setCustomValidity('Рік створення не може бути більшим за поточний!');
        } else {
            yearField.setCustomValidity('');
        }
    });
}

// Обробник події change: здійснює динамічну фільтрацію карток за обраною категорією
const categoryFilter = document.querySelector('#category-filter');

if (categoryFilter) {
    categoryFilter.addEventListener('change', () => {
        //Vue сам перемалює галерею, коли змінюється selectedCategory
        vm.selectedCategory = categoryFilter.value;
    });
}
