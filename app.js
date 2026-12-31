let appsettings = {};
let translations = {};

let items = [];
let navCache = [];
let searchData = [];

let currentLang = 'en';
let typeMods = {};

const MEMORY_ICON = '🧠';
const MOON_ICON = '🌙';
const SUN_ICON = '☀️';

const THEME_KEY = 'theme';
const DARK_THEME = 'dark-theme';
const LIGHT_THEME = 'light-theme';

const LANGUAGE_KEY = 'language';
const EN_LANGUAGE = 'en';
const RU_LANGUAGE = 'ru';

const RU_LOCALE = 'ru-RU';
const EN_LOCALE = 'en-US';

const NEW_THRESHOLD_MS = 14 * 24 * 60 * 60 * 1000;
const thresholdDate = Date.now() - NEW_THRESHOLD_MS;

const DEFAULT_COMMENT = '—';
const MEMORY_TYPE = 'memories';
const SHOW_MEMORIES_UI = false;
const TYPE_MODS_QUERY_PARAMETER = 'type';

const cardsObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        const cardLink = entry.target;
        const itemId = parseInt(cardLink.dataset.id, 10);
        const item = items.find(i => i.id === itemId);

        if (!item) return;

        if (entry.isIntersecting) {
            fillCardData(cardLink, item);
        } else {
            clearCardData(cardLink);
        }
    });
}, {
    root: null,
    rootMargin: "300px 0px 300px 0px"
});

async function initApp() {
    try {
        const [savedTheme, savedLang] = [
            localStorage.getItem(THEME_KEY) || DARK_THEME,
            localStorage.getItem(LANGUAGE_KEY) || EN_LANGUAGE
        ];

        document.body.classList.add(savedTheme);
        currentLang = savedLang;

        const [appsettingsJson, translationsJson, itemsJson] = await Promise.all([
            fetch('appsettings.json').then(r => r.json()),
            fetch('translations.json').then(r => r.json()),
            fetch('items.json').then(r => r.json())
        ]);

        appsettings = appsettingsJson;
        if (SHOW_MEMORIES_UI) appsettings.types.push(MEMORY_TYPE);

        translations = translationsJson

        items = itemsJson.map((item, index) => ({
            ...item,
            id: index + 1,
            isNew: new Date(item.updatedAt).getTime() >= thresholdDate
        }));

        setTitleAndFooter();
        renderFooterLinks();
        initCategories();
        initSearchTypes();
        applyTranslations();
        initGallery();
        initControls();
        initSearch();
        initBackToTop();
        syncFooterHeight();

    } catch (err) {
        console.error("Internal server error:", err);
    }
}

function initBackToTop() {
    const catalog = document.querySelector('main');
    const button = document.getElementById('back-to-top');
    const updateVisibility = () => {
        button.hidden = catalog.scrollTop < 150;
    };

    catalog.addEventListener('scroll', updateVisibility, { passive: true });
    updateVisibility();

    button.addEventListener('click', () => {
        catalog.focus({ preventScroll: true });
        catalog.scrollTo({ top: 0 });
        if (location.hash.startsWith('#section-')) {
            history.replaceState(history.state, '', location.pathname + location.search);
        }
    });
}

function syncFooterHeight() {
    const footer = document.querySelector('.footer');
    const observer = new ResizeObserver(([entry]) => {
        footer.style.minHeight = `${entry.borderBoxSize[0].blockSize}px`;
    });
    observer.observe(document.querySelector('.header'), { box: 'border-box' });
}

function setTitleAndFooter() {
    const year = new Date().getFullYear();
    const titleText = appsettings.title;

    const footer = document.getElementById('footer-copyright');

    document.title = titleText;
    footer.textContent = `© ${year} ${titleText}`;
}

function initCategories() {
    const categoriesLinksContainer = document.getElementById('categories-links');
    const mainContainer = document.getElementById('main-container');

    appsettings.categories.forEach(category => {
        addCategorySectionLink(categoriesLinksContainer, category);
        addCategorySection(mainContainer, category);
    });
}

function addCategorySectionLink(container, category) {
    const categorySection = document.createElement('a');

    categorySection.id = `nav-${category}`;
    categorySection.href = `#section-${category}`;

    container.appendChild(categorySection);
}

function addCategorySection(container, category) {
    const section = document.createElement('section');
    section.className = 'category-section';
    section.id = `section-${category}`;

    const h2 = document.createElement('h2');
    h2.className = 'section-title';
    h2.id = `title-${category}`;

    const div = document.createElement('div');
    div.className = 'items-grid';
    div.id = `grid-${category}`;

    section.appendChild(h2);
    section.appendChild(div);

    container.appendChild(section);
}

function initSearchTypes() {
    const searchWrapperContainer = document.getElementById('search-wrapper-container');

    [...appsettings.types].reverse().forEach(type => {
        typeMods[type] = false;

        const button = document.createElement('button');

        button.classList.add("type-btn", "custom-tooltip");
        button.id = `${type}-toggle`;
        button.setAttribute('aria-pressed', 'false');

        searchWrapperContainer.prepend(button);
    });
}

function createItemCard(item) {
    const cardLink = document.createElement('a');
    cardLink.href = item.sourceUrl || `${appsettings.itemSourceUrl}/${item.sourceId}`;
    cardLink.target = "_blank";
    cardLink.rel = "noopener noreferrer";
    cardLink.className = 'item-card';
    cardLink.dataset.id = item.id;
    cardLink.dataset.loaded = "false";

    const displayName = item.translatedName && item.translatedName[currentLang] 
        ? item.translatedName[currentLang] 
        : (item.name || '');

    const info = document.createElement('div');
    info.className = 'item-info';
    
    const title = document.createElement('h3');
    title.className = 'item-title';
    title.textContent = displayName;
    
    info.appendChild(title);
    cardLink.appendChild(info);

    cardsObserver.observe(cardLink);

    return cardLink;
}

function fillCardData(cardLink, item) {
    if (cardLink.dataset.loaded === "true") return;

    const t = translations[currentLang];

    if (item.isNew) {
        const badge = document.createElement('div');
        badge.className = 'new-badge';
        badge.textContent = t.newLabel;
        cardLink.appendChild(badge);
    }

    const coverWrap = document.createElement('div');
    coverWrap.className = 'item-cover-wrap';

    const displayName = item.translatedName && item.translatedName[currentLang] 
        ? item.translatedName[currentLang] 
        : (item.name || '');

    const img = document.createElement('img');
    img.className = 'item-cover';
    img.src = `${appsettings.itemImageUrl}/${item.imageId}`;
    img.alt = displayName;
    img.loading = 'lazy';
    coverWrap.appendChild(img);

    const statsText = t.itemStats;
    const dateObj = new Date(item.updatedAt);
    const formattedDate = dateObj.toLocaleDateString(currentLang === RU_LANGUAGE ? RU_LOCALE : EN_LOCALE, {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });

    const statsOverlay = document.createElement('div');
    statsOverlay.className = 'item-stats-overlay';
    
    statsOverlay.innerHTML = `
        <div class="stats-item">
            <span class="stats-label">${statsText.added}</span>
            <span class="stats-value">${formattedDate}</span>
        </div>
    `;

    if (SHOW_MEMORIES_UI) {
        statsOverlay.insertAdjacentHTML('beforeend', `
            <div class="stats-item">
                <span class="stats-label">${statsText.comment}</span>
                <span class="stats-value comment-text"></span>
            </div>
        `);
        statsOverlay.querySelector('.comment-text').textContent = `«${item.comment?.[currentLang] || DEFAULT_COMMENT}»`;
    }
    
    coverWrap.appendChild(statsOverlay);

    const infoEl = cardLink.querySelector('.item-info');
    cardLink.insertBefore(coverWrap, infoEl);

    cardLink.dataset.loaded = "true";
}

function clearCardData(cardLink) {
    if (cardLink.dataset.loaded !== "true") return;
    
    const coverWrap = cardLink.querySelector('.item-cover-wrap');
    if (coverWrap) coverWrap.remove();
    
    const badge = cardLink.querySelector('.new-badge');
    if (badge) badge.remove();

    cardLink.dataset.loaded = "false";
}

function applyTranslations() {
    const searchInput = document.getElementById('items-search');

    const t = translations[currentLang];
    
    const update = (ids, value) => {
        ids.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.textContent = value;
        });
    };

    appsettings.categories.forEach(category => {
        update([`nav-${category}`, `title-${category}`], t.categories[category]);
    });
    
    update(['no-results-message'], t.noResults);

    const backToTop = document.getElementById('back-to-top');
    backToTop.title = t.backToTop;
    backToTop.setAttribute('aria-label', t.backToTop);

    appsettings.links.forEach(link => {
        update([link.id], t.links[link.id]);
    });

    appsettings.types.forEach(type => {
        const typeBtn = document.getElementById(`${type}-toggle`);

        typeBtn.dataset.tooltip = type === MEMORY_TYPE ? t.memoriesType : t.types[type].tooltip;
        typeBtn.setAttribute('aria-label', typeBtn.dataset.tooltip);
        typeBtn.textContent = type === MEMORY_TYPE ? MEMORY_ICON : t.types[type].icon;
    });

    searchInput.placeholder = t.searchPlaceholder;

    document.querySelectorAll('.item-card').forEach(card => {
        const itemId = parseInt(card.dataset.id, 10);
        const item = items.find(i => i.id === itemId);

        if (item) {
            const titleEl = card.querySelector('.item-title');
            const imgEl = card.querySelector('.item-cover');

            const newDisplayName = item.translatedName && item.translatedName[currentLang]
                ? item.translatedName[currentLang]
                : item.name;

            if (titleEl) titleEl.textContent = newDisplayName;
            if (imgEl) imgEl.alt = newDisplayName;
        }
    });
}

function initGallery() {
    appsettings.categories.forEach(category => {
        const gridContainer = document.getElementById(`grid-${category}`);
        const sectionElement = document.getElementById(`section-${category}`);
        const navLink = document.getElementById(`nav-${category}`);

        const currentItems = items.filter(item => item.category === category);
        
        if (currentItems.length === 0) {
            if (sectionElement) sectionElement.style.display = 'none';
            if (navLink) navLink.style.display = 'none';
            return;
        }
        
        currentItems.sort((a, b) => {
            if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;

            const getName = (item) => {
                if (item.translatedName && item.translatedName[currentLang]) {
                    return item.translatedName[currentLang];
                }
                return item.name || '';
            };

            const nameA = getName(a);
            const nameB = getName(b);

            return nameA.localeCompare(nameB);
        });
        
        if (gridContainer) {
            gridContainer.innerHTML = '';
            const fragment = document.createDocumentFragment();
            
            currentItems.forEach(item => {
                fragment.appendChild(createItemCard(item));
            });
            
            gridContainer.appendChild(fragment);
        }
    });

    refreshSearchCache();
    updateNavVisibility();
}

function initControls() {
    const themeBtn = document.getElementById('theme-toggle');
    const langBtn = document.getElementById('lang-toggle');
    const searchInput = document.getElementById('items-search');

    const updateThemeIcon = () => {
        const isDark = document.body.classList.contains(DARK_THEME);
        themeBtn.textContent = isDark ? SUN_ICON : MOON_ICON;
    };

    const updateLanguageText = () => {
        langBtn.textContent = (currentLang === RU_LANGUAGE) ? EN_LANGUAGE : RU_LANGUAGE;
    };

    updateThemeIcon();
    updateLanguageText();

    themeBtn.addEventListener('click', () => {
        const isDark = document.body.classList.contains(DARK_THEME);
        const nextTheme = isDark ? LIGHT_THEME : DARK_THEME;
        
        document.body.classList.replace(isDark ? DARK_THEME : LIGHT_THEME, nextTheme);
        localStorage.setItem(THEME_KEY, nextTheme);
        
        updateThemeIcon();
    });

    langBtn.addEventListener('click', () => {
        currentLang = (currentLang === RU_LANGUAGE) ? EN_LANGUAGE : RU_LANGUAGE;
        localStorage.setItem(LANGUAGE_KEY, currentLang);
        
        updateLanguageText();
        applyTranslations();
        initGallery();

        const term = searchInput.value.toLowerCase();
        performSearch(term); 
    });

    appsettings.types.forEach(type => {
        const typeBtn = document.getElementById(`${type}-toggle`);

        typeBtn.addEventListener('click', () => {
            setTypeActive(type, !typeMods[type]);
            updateTypeModsQueryParam();

            performSearch(searchInput ? searchInput.value.toLowerCase() : '');
        });
    });
}

function setTypeActive(type, active) {
    typeMods[type] = active;
    const button = document.getElementById(`${type}-toggle`);
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
}

function initNavCache() {
    navCache = appsettings.categories.map(category => ({
        section: document.getElementById(`section-${category}`),
        navLink: document.getElementById(`nav-${category}`)
    })).filter(item => item.section && item.navLink);
}

function updateNavVisibility() {
    if (navCache.length === 0) initNavCache();

    navCache.forEach(({ section, navLink }) => {
        const hasVisible = Array.from(section.querySelectorAll('.item-card'))
            .some(card => card.style.display !== 'none');

        navLink.style.display = hasVisible ? 'inline-block' : 'none';
    });
}

function refreshSearchCache() {
    searchData = Array.from(document.querySelectorAll('.item-card')).map(card => {
        const itemId = parseInt(card.dataset.id, 10);
        const item = items.find(i => i.id === itemId);
        
        let searchString = '';
        let hasMemory = false;

        if (item) {
            if (item.name) searchString += item.name.toLowerCase() + ' ';
            if (item.translatedName) {
                if (item.translatedName.ru) searchString += item.translatedName.ru.toLowerCase() + ' ';
                if (item.translatedName.en) searchString += item.translatedName.en.toLowerCase() + ' ';
            }

            const userComment = item.comment ? (currentLang === RU_LANGUAGE ? item.comment.ru : item.comment.en) : '';
            hasMemory = userComment && userComment !== DEFAULT_COMMENT && userComment.trim() !== '';
        }

        return {
            element: card,
            searchNames: searchString.trim(),
            hasMemory: hasMemory,
            types: item?.types ?? []
        };
    });
}

function initSearch() {
    const searchInput = document.getElementById('items-search');
    const clearBtn = document.getElementById('clear-search');

    const urlParams = new URLSearchParams(window.location.search);
    const initialTerm = urlParams.get('search');
    // Keep shared links with ?memories=true working while the control is hidden.
    typeMods[MEMORY_TYPE] = urlParams.get(MEMORY_TYPE) === 'true';
    const selectedTypes = urlParams.getAll(TYPE_MODS_QUERY_PARAMETER);
    appsettings.types.forEach(type => {
        setTypeActive(type, type === MEMORY_TYPE ? typeMods[MEMORY_TYPE] : selectedTypes.includes(type));
    });
    
    const toggleClearButton = (term) => {
        clearBtn.style.display = term ? 'flex' : 'none';
    };
    
    if (initialTerm) {
        searchInput.value = initialTerm;
        toggleClearButton(initialTerm);
    }

    performSearch((initialTerm || '').toLowerCase());

    let debounceTimer;
    searchInput.addEventListener('input', (e) => {
        const term = e.target.value.toLowerCase();
        toggleClearButton(term);
        
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            performSearch(term);
            updateSearchQueryParam(term);
        }, 100);
    });

    clearBtn.addEventListener('click', () => {
        clearTimeout(debounceTimer);
        searchInput.value = '';
        toggleClearButton('');
        performSearch('');
        updateSearchQueryParam('');
        searchInput.focus();
    });
}

function performSearch(term) {
    let hasAnyVisible = false;
    const selectedTypes = appsettings.types.filter(type => type !== MEMORY_TYPE && typeMods[type]);

    searchData.forEach(data => {
        const isMatch = data.searchNames.includes(term);
        const matchesMemories = !typeMods[MEMORY_TYPE] || data.hasMemory;

        const matchesTypes = selectedTypes.length === 0 || selectedTypes.some(type => data.types.includes(type));
        const shouldShow = isMatch && matchesMemories && matchesTypes;
        data.element.style.display = shouldShow ? 'flex' : 'none';

        if (shouldShow) hasAnyVisible = true;
    });

    appsettings.categories.forEach(category => {
        const section = document.getElementById(`section-${category}`);
        if (!section) return;

        const hasVisibleInSection = Array.from(section.querySelectorAll('.item-card'))
            .some(card => card.style.display !== 'none');
        
        section.style.display = hasVisibleInSection ? 'flex' : 'none';
    });

    const noResultsEl = document.getElementById('no-results-message');
    if (noResultsEl) {
        noResultsEl.style.display = hasAnyVisible ? 'none' : 'block';
    }

    updateNavVisibility();
}

function updateSearchQueryParam(term) {
    const url = new URL(window.location);

    if (term) {
        url.searchParams.set('search', term);
    } else {
        url.searchParams.delete('search');
    }

    window.history.replaceState(null, '', url);
}

function updateTypeModsQueryParam() {
    const url = new URL(window.location);

    url.searchParams.delete(TYPE_MODS_QUERY_PARAMETER);
    appsettings.types.forEach(type => {
        if (type !== MEMORY_TYPE && typeMods[type]) {
            url.searchParams.append(TYPE_MODS_QUERY_PARAMETER, type);
        }
    });

    if (typeMods[MEMORY_TYPE]) url.searchParams.set(MEMORY_TYPE, 'true');
    else url.searchParams.delete(MEMORY_TYPE);

    window.history.replaceState(null, '', url);
}

function renderFooterLinks() {
    const container = document.getElementById('footer-links');

    appsettings.links.forEach(link => {
        const a = document.createElement('a');
        
        a.id = link.id;
        a.href = link.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";

        container.appendChild(a);
    });
}

document.addEventListener('DOMContentLoaded', initApp);
