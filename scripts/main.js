const site = window.LN_SITE || {};
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
// Zdarzenia dla analityki: main.js nie zależy od GA4 – analytics.js wysyła je tylko po zgodzie i tylko z listy dozwolonych.
const track = (name, params = {}) => document.dispatchEvent(new CustomEvent('ln:track', { detail:{ name, params } }));
// Podstrony (Release 1.3): ścieżka do katalogu głównego strony ('' na stronie głównej, '../../' na stronie realizacji).
const ROOT = document.body.dataset.root || '';
const projectPath = project => project.page || project.slug;
const projectUrl = project => `${ROOT}realizacje/${projectPath(project)}/`;
// Ścieżki zdjęć z data.js są względem katalogu głównego — na podstronach z prefiksem ROOT.
const asset = src => `${ROOT}${src}`;
const HTML_ESCAPES = { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' };
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => HTML_ESCAPES[ch]);

function setScrollProgress(){
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const value = max > 0 ? (window.scrollY / max) * 100 : 0;
  document.documentElement.style.setProperty('--scroll', value.toFixed(2));
}
window.addEventListener('scroll', setScrollProgress, { passive:true });
setScrollProgress();

const navToggle = $('#navToggle');
const navToggleMobile = $('#navToggleMobile');
const siteHeader = $('#siteHeader');
const setHeaderState = () => siteHeader?.classList.toggle('is-scrolled', window.scrollY > 24);
window.addEventListener('scroll', setHeaderState, { passive:true });
setHeaderState();
function setNav(open){
  const wasOpen = document.body.classList.contains('nav-open');
  document.body.classList.toggle('nav-open', open);
  if(open && !wasOpen) setTimeout(() => $('.site-nav__list a')?.focus({ preventScroll:true }), 60);
  navToggle?.setAttribute('aria-expanded', String(open));
  navToggleMobile?.setAttribute('aria-expanded', String(open));
  navToggleMobile?.setAttribute('aria-label', open ? 'Zamknij menu' : 'Otwórz menu');
}
function toggleNav(){ setNav(!document.body.classList.contains('nav-open')); }
navToggle?.addEventListener('click', toggleNav);
navToggleMobile?.addEventListener('click', toggleNav);
// Linki do sekcji zamykają menu i galerię (np. „Porozmawiajmy o Twoim wnętrzu” w galerii prowadzi do Kontaktu).
$$('a[href^="#"]').forEach(link => link.addEventListener('click', () => { setNav(false); closeProject(); }));

document.addEventListener('click', e => {
  if(document.body.classList.contains('nav-open') && !e.target.closest('.site-nav') && !e.target.closest('.site-header__menu')) setNav(false);
});

document.addEventListener('keydown', e => {
  const navOpen = document.body.classList.contains('nav-open');
  if(e.key === 'Escape' && navOpen){ setNav(false); navToggleMobile?.focus(); }
  // Menu pełnoekranowe (mobile): fokus pozostaje w menu i przycisku zamknięcia.
  if(e.key === 'Tab' && navOpen){
    const items = [...$$('.site-header__social a'), navToggleMobile, ...$$('.site-nav a')].filter(el => el && el.getClientRects().length);
    const first = items[0], last = items[items.length - 1];
    if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
    else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
  }
});

// Bez IntersectionObserver treść pokazuje się od razu (nigdy nie zostaje niewidoczna).
const observer = !('IntersectionObserver' in window) ? { observe: el => el.classList.add('is-visible'), unobserve(){} } : new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if(entry.isIntersecting){
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    }
  });
}, { threshold:.12, rootMargin:'0px 0px -6% 0px' });
$$('.reveal').forEach(el => observer.observe(el));


function projectMeta(project){
  return [
    project.area ? `<span style="text-transform:none;">${project.area}</span>` : '',
    project.location,
    project.year
  ].filter(Boolean).join(' · ');
}

function projectImageAlt(project){
  return [`Realizacja ${project.title}`, project.location].filter(Boolean).join(', ');
}

// Portfolio w układzie magazynu: 3 wyróżnione realizacje + siatka o zmiennych proporcjach.
// Każda realizacja ma kotwicę (#realizacja-<slug>) — gotowe pod przyszłe podstrony projektów.
const FEATURED_PROJECTS = ['bernardynska', 'ksiecia-witolda', 'nowoczesna-stodola'];
function projectItem(project, number, variant){
  const description = variant.startsWith('feature') && project.description ? `<p class="work-item__desc">${project.description}</p>` : '';
  return `
    <article class="work-item work-item--${variant} reveal" id="realizacja-${project.slug}" data-slug="${project.slug}">
      <button class="work-item__open project-card" type="button" data-project="${project.slug}" aria-label="Zobacz realizację ${project.title}">
        <img src="${asset(project.cover)}" alt="${projectImageAlt(project)}" loading="lazy" decoding="async">
        <span class="work-item__hint" aria-hidden="true">Zobacz realizację</span>
      </button>
      <div class="work-item__caption">
        <span class="work-item__no" aria-hidden="true">${String(number).padStart(2, '0')}</span>
        <h3>${project.title}</h3>
        <p class="work-item__meta">${projectMeta(project)}</p>
        ${description}
        <a class="work-item__more" href="${projectUrl(project)}" data-details="${project.slug}" aria-label="Szczegóły realizacji ${project.title}">Szczegóły</a>
      </div>
    </article>`;
}

function renderProjects(){
  const featuredWrap = $('#projectsFeatured');
  const grid = $('#projectsGrid');
  if(!grid) return;
  const projects = site.projects || [];
  const featured = featuredWrap ? FEATURED_PROJECTS.map(slug => projects.find(p => p.slug === slug)).filter(Boolean) : [];
  const rest = projects.filter(p => !featured.includes(p));
  let number = 0;
  if(featuredWrap && featured.length){
    const [first, ...pair] = featured;
    const variants = ['feature-tall', 'feature-offset'];
    featuredWrap.innerHTML = projectItem(first, ++number, 'feature-wide') +
      `<div class="work__pair">${pair.map((p, i) => projectItem(p, ++number, variants[i])).join('')}</div>`;
  }
  // Wiersze: szeroka+wąska+wąska | wąska+wąska+szeroka | szeroka+szeroka (desktop 4 kolumny, telefon 2).
  const pattern = ['wide', 'narrow', 'narrow', 'narrow', 'narrow', 'wide', 'wide', 'wide'];
  grid.innerHTML = rest.map((p, i) => projectItem(p, ++number, pattern[i % pattern.length])).join('');
  $$('.work-item').forEach(item => observer.observe(item));
  $$('[data-project]').forEach(button => button.addEventListener('click', () => openProject(button.dataset.project)));
}

function renderServices(){
  const wrap = $('#servicesGrid');
  if(!wrap) return;
  const previewImages = [
    'assets/NOWE ASSETY/KONSULTACJE.webp',
    'assets/NOWE ASSETY/INWENTARYZACJA k.webp',
    'assets/NOWE ASSETY/PROJEKT.webp',
    'assets/NOWE ASSETY/nadzor.webp',
    'assets/NOWE ASSETY/HOME STAGING.webp'
  ];
  wrap.innerHTML = (site.services || []).map((item, index) => `
    <article class="service-row reveal" tabindex="0" aria-expanded="false">
      <div class="service-row__mark"><span>Usługa</span><b>${item[0]}</b></div>
      <div>
        <h3>${item[1]}</h3>
        <p>${item[2]}</p>
      </div>
      <aside class="service-row__preview" aria-hidden="true">
        <button class="service-row__previewClose" type="button" aria-label="Zamknij podgląd usługi">×</button>
        <img data-src="${previewImages[index % previewImages.length]}" alt="" decoding="async">
        <div class="service-row__previewCopy">
          <span>Usługa ${item[0]}</span>
          <strong>${item[1]}</strong>
          <p>${item[2]}</p>
        </div>
      </aside>
    </article>
  `).join('');
  const rows = $$('.service-row', wrap);
  let activePreview = null;
  let activePreviewParent = null;
  let activePreviewNextSibling = null;
  const root = document.documentElement;
  // Duże zdjęcia podglądów ładują się dopiero przy zamiarze otwarcia (najechanie, dotyk, fokus, klik),
  // a na desktopie z myszką – gdy lista usług zbliża się do ekranu, żeby podgląd na hover był od razu gotowy.
  const previewImgs = rows.map(row => row.querySelector('.service-row__preview img'));
  const loadPreviewImage = row => {
    const img = previewImgs[rows.indexOf(row)];
    if(!img || img.getAttribute('src') || !img.dataset.src) return;
    img.addEventListener('load', () => img.classList.add('is-loaded'), { once:true });
    img.src = img.dataset.src;
  };
  if(window.matchMedia('(min-width:1181px) and (hover:hover)').matches){
    const previewPrefetch = new IntersectionObserver(entries => {
      if(!entries.some(entry => entry.isIntersecting)) return;
      previewPrefetch.disconnect();
      rows.forEach(loadPreviewImage);
    }, { rootMargin:'400px 0px' });
    previewPrefetch.observe(wrap);
  }

  const restoreActivePreview = () => {
    if(activePreview && activePreviewParent){
      activePreviewParent.insertBefore(activePreview, activePreviewNextSibling);
      activePreview.classList.remove('is-floating');
    }
    activePreview = null;
    activePreviewParent = null;
    activePreviewNextSibling = null;
    root.style.removeProperty('--scrollbar-compensation');
  };

  const closePreviews = () => {
    rows.forEach(row => {
      row.classList.remove('is-preview-open');
      row.setAttribute('aria-expanded', 'false');
      row.querySelector('.service-row__preview')?.setAttribute('aria-hidden', 'true');
    });
    activePreview?.setAttribute('aria-hidden', 'true');
    restoreActivePreview();
    document.body.classList.remove('service-preview-open');
  };
  // Świadome zainteresowanie usługą: otwarcie podglądu dotykiem/klawiaturą lub klik na desktopie (samo najechanie się nie liczy); raz na usługę.
  const trackedServices = new Set();
  const trackService = (row, interaction) => {
    const index = rows.indexOf(row);
    const item = (site.services || [])[index];
    if(!item || trackedServices.has(index)) return;
    trackedServices.add(index);
    track('select_content', { content_type:'service', content_id:`service_${index + 1}`, content_name:item[1], interaction });
  };
  const openPreview = (row, interaction = 'click') => {
    if(!window.matchMedia('(max-width:1180px)').matches){ trackService(row, interaction); return; }
    const willOpen = !row.classList.contains('is-preview-open');
    closePreviews();
    if(!willOpen) return;
    trackService(row, interaction);
    loadPreviewImage(row);
    row.classList.add('is-preview-open');
    row.setAttribute('aria-expanded', 'true');
    const preview = row.querySelector('.service-row__preview');
    preview?.setAttribute('aria-hidden', 'false');
    if(preview){
      activePreview = preview;
      activePreviewParent = preview.parentElement;
      activePreviewNextSibling = preview.nextSibling;
      preview.classList.add('is-floating');
      document.body.appendChild(preview);
      const scrollbarCompensation = Math.max(0, window.innerWidth - root.clientWidth);
      root.style.setProperty('--scrollbar-compensation', `${scrollbarCompensation}px`);
    }
    document.body.classList.add('service-preview-open');
  };
  rows.forEach(row => {
    observer.observe(row);
    ['pointerenter', 'pointerdown', 'focus'].forEach(type => row.addEventListener(type, () => loadPreviewImage(row), { passive:true }));
    row.addEventListener('click', event => {
      if(event.target.closest('.service-row__previewClose')) return;
      openPreview(row, event.pointerType === 'touch' ? 'tap' : 'click');
    });
    row.addEventListener('keydown', event => {
      if(event.key === 'Enter' || event.key === ' '){
        event.preventDefault();
        openPreview(row, 'keyboard');
      }
    });
    row.querySelector('.service-row__previewClose')?.addEventListener('click', event => {
      event.stopPropagation();
      closePreviews();
    });
  });
  document.addEventListener('click', event => {
    if(
      document.body.classList.contains('service-preview-open') &&
      !event.target.closest('.service-row') &&
      !event.target.closest('.service-row__preview')
    ) closePreviews();
  });
}

function renderAbout(){
  const about = $('#aboutBody');
  if(!about) return;
  const paragraphs = (site.about || []).map(p => `<p>${p}</p>`);
  about.innerHTML = paragraphs.slice(0, 2).join('') + (paragraphs.length > 2
    ? `<details class="studio__more"><summary>Czytaj więcej o pracowni</summary>${paragraphs.slice(2).join('')}</details>` : '');
}

let currentProject = null;
let galleryReturnFocus = null;
let currentIndex = 0;
function openProject(slug, startIndex = 0){
  const project = (site.projects || []).find(p => p.slug === slug);
  if(!project) return;
  // Zainteresowanie realizacją = otwarcie galerii (przesunięcia zdjęć nie są mierzone). Konwersja to wyłącznie generate_lead.
  track('select_content', { content_type:'project', content_id:project.slug, content_name:project.title, interaction:'open' });
  currentProject = project;
  currentIndex = 0;
  $('#modalTitle').textContent = project.title;
  $('#modalMeta').innerHTML = projectMeta(project);
  $('#modalDesc').textContent = project.description || '';
  const credit = $('#modalCredit');
  if(credit){ credit.textContent = project.photoCredit ? `Fot. ${project.photoCredit}` : ''; credit.hidden = !project.photoCredit; }
  // Link do strony realizacji (ukryty, gdy galeria jest otwarta na tej stronie).
  const pageLink = $('#modalPage');
  if(pageLink){
    pageLink.href = projectUrl(project);
    pageLink.hidden = $('[data-project-page]')?.dataset.projectPage === project.slug;
  }
  const thumbs = $('#galleryThumbs');
  thumbs.innerHTML = project.images.map((src, i) => `
    <button type="button" data-index="${i}" aria-label="Pokaż zdjęcie ${i + 1}"><img src="${asset(galleryThumbSrc(src))}" data-full="${asset(src)}" alt="" loading="lazy" decoding="async"></button>
  `).join('');
  $$('#galleryThumbs img').forEach(thumb => thumb.addEventListener('error', () => { if(thumb.src !== thumb.dataset.full) thumb.src = thumb.dataset.full; }, { once:true }));
  $$('#galleryThumbs button').forEach(btn => btn.addEventListener('click', () => showImage(Number(btn.dataset.index))));
  if(!$('#projectModal').classList.contains('is-open')) galleryReturnFocus = document.activeElement;
  $('#projectModal').classList.add('is-open');
  $('#projectModal').setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  document.body.classList.add('gallery-open');
  showImage(Math.max(0, Math.min(startIndex, project.images.length - 1)));
  setTimeout(() => $('.project-modal__close')?.focus({ preventScroll:true }), 40);
}
// Lekkie miniatury paska galerii (assets/projects/<slug>/thumbs/); pełne zdjęcie ładuje się dopiero przy wyświetleniu.
function galleryThumbSrc(src){
  return src.replace(/\/([^/]+)$/, '/thumbs/$1');
}

function preloadGalleryImage(index){
  const images = currentProject?.images || [];
  if(images.length < 2) return;
  const next = new Image();
  next.decoding = 'async';
  next.src = asset(images[(index + images.length) % images.length]);
}

function galleryImageAlt(index, total){
  return `${currentProject?.title || 'Realizacja'} – zdjęcie ${index + 1} z ${total}`;
}

function showImage(index){
  if(!currentProject) return;
  const images = currentProject.images || [];
  if(!images.length) return;
  const nextIndex = (index + images.length) % images.length;
  const direction = nextIndex >= currentIndex ? 'next' : 'prev';
  const img = $('#galleryImage');
  if(!img.src || img.src.endsWith('/')){
    currentIndex = nextIndex;
    img.src = asset(images[currentIndex]);
    img.alt = galleryImageAlt(currentIndex, images.length);
  } else {
    img.classList.remove('is-animating-next','is-animating-prev');
    void img.offsetWidth;
    img.classList.add(direction === 'next' ? 'is-animating-next' : 'is-animating-prev');
    setTimeout(() => {
      currentIndex = nextIndex;
      img.src = asset(images[currentIndex]);
      img.alt = galleryImageAlt(currentIndex, images.length);
    }, 110);
    setTimeout(() => {
      img.classList.remove('is-animating-next','is-animating-prev');
    }, 420);
  }
  $$('#galleryThumbs button').forEach((btn, i) => { btn.classList.toggle('is-active', i === nextIndex); if(i === nextIndex) btn.setAttribute('aria-current', 'true'); else btn.removeAttribute('aria-current'); });
  preloadGalleryImage(nextIndex + 1);
}
function closeProject(){
  if(!$('#projectModal')?.classList.contains('is-open')) return;
  $('#projectModal').classList.remove('is-open');
  $('#projectModal').setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  document.body.classList.remove('gallery-open');
  if(galleryReturnFocus && document.contains(galleryReturnFocus)) galleryReturnFocus.focus({ preventScroll:true });
  galleryReturnFocus = null;
}
$('#galleryPrev')?.addEventListener('click', () => showImage(currentIndex - 1));
$('#galleryNext')?.addEventListener('click', () => showImage(currentIndex + 1));
$$('[data-close]').forEach(el => el.addEventListener('click', closeProject));
document.addEventListener('keydown', e => {
  if(e.key === 'Escape') closeProject();
  if($('#projectModal')?.classList.contains('is-open') && e.key === 'ArrowRight') showImage(currentIndex + 1);
  if($('#projectModal')?.classList.contains('is-open') && e.key === 'ArrowLeft') showImage(currentIndex - 1);
  if($('#projectModal')?.classList.contains('is-open') && e.key === 'Tab'){
    const panel = $('.project-modal__panel');
    const focusable = $$('button, [href], [tabindex]:not([tabindex="-1"])', panel).filter(el => el.getClientRects().length);
    if(!focusable.length) return;
    const first = focusable[0], last = focusable[focusable.length - 1];
    if(!panel.contains(document.activeElement)){ e.preventDefault(); first.focus(); }
    else if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
    else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
  }
});
// Gest przesunięcia zdjęcia w galerii (ekrany dotykowe).
let galleryTouch = null;
$('.gallery')?.addEventListener('touchstart', e => { galleryTouch = e.touches.length === 1 ? { x:e.touches[0].clientX, y:e.touches[0].clientY } : null; }, { passive:true });
$('.gallery')?.addEventListener('touchend', e => {
  if(!galleryTouch) return;
  const dx = e.changedTouches[0].clientX - galleryTouch.x, dy = e.changedTouches[0].clientY - galleryTouch.y;
  galleryTouch = null;
  if(Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) showImage(currentIndex + (dx < 0 ? 1 : -1));
}, { passive:true });

// Strony realizacji: zdjęcia i przycisk „Otwórz galerię” otwierają tę samą galerię od wybranego zdjęcia.
document.addEventListener('click', event => {
  const opener = event.target.closest('[data-gallery]');
  if(opener){ openProject(opener.dataset.gallery, Number(opener.dataset.index) || 0); return; }
  // Przejście do strony realizacji (z karty portfolio) — zainteresowanie realizacją, bez danych osobowych.
  const details = event.target.closest('[data-details]');
  if(details){
    const project = (site.projects || []).find(p => p.slug === details.dataset.details);
    if(project) track('select_content', { content_type:'project', content_id:project.slug, content_name:project.title, interaction:'details' });
  }
});

// Opinie klientów: wyłącznie wpisy zatwierdzone (approved: true) z data.js; bez nich sekcja pozostaje ukryta.
function renderTestimonials(){
  const section = $('#opinie');
  const list = $('#testimonialsList');
  const items = (site.testimonials || []).filter(item => item && item.approved === true && item.quote && item.author);
  if(!section || !list || !items.length) return;
  list.innerHTML = items.map(item => {
    const project = (site.projects || []).find(p => p.slug === item.project);
    return `<li class="testimonial">
      <blockquote><p>${escapeHtml(item.quote)}</p></blockquote>
      <p class="testimonial__author">${escapeHtml(item.author)}${item.context ? `<span>${escapeHtml(item.context)}</span>` : ''}</p>
      ${project ? `<a class="testimonial__project" href="${projectUrl(project)}">${escapeHtml(project.title)}</a>` : ''}
    </li>`;
  }).join('');
  section.hidden = false;
  $$('.reveal', section).forEach(el => observer.observe(el));
}

// Pytania i odpowiedzi: pierwsze rozwinięcie pytania = zainteresowanie tematem (raz na pytanie).
$$('.faq-item').forEach((item, index) => item.addEventListener('toggle', () => {
  if(!item.open || item.dataset.tracked) return;
  item.dataset.tracked = '1';
  track('select_content', { content_type:'faq', content_id:`faq_${index + 1}`, content_name:item.querySelector('summary')?.textContent.trim() || '' });
}));

renderProjects();
renderServices();
renderAbout();
renderTestimonials();

const formNote = $('#formNote');
const formStatus = new URLSearchParams(window.location.search).get('form');

if (formNote && formStatus) {
  const formMessages = {
    success: 'Dziękujemy. Wiadomość została wysłana.',
    error: 'Uzupełnij wymagane pola i spróbuj ponownie.',
    fail: 'Nie udało się wysłać wiadomości. Spróbuj ponownie lub napisz bezpośrednio na adres e-mail.'
  };

  const message = formMessages[formStatus];
  if (message) {
    formNote.textContent = message;
    formNote.classList.add(formStatus === 'success' ? 'form-note--success' : 'form-note--error');
  }
}

// Mobilny skrót „Umów konsultację” (≤760 px): widoczny tylko przy przewijaniu w górę, poza hero i sekcją Kontakt;
// ukryty przy otwartym menu, galerii, podglądzie usługi, banerze cookies i podczas wpisywania w formularzu.
(() => {
  const cta = $('.mobile-cta');
  const hero = $('#start');
  const contact = $('#kontakt');
  if(!cta || !hero || !contact || !('IntersectionObserver' in window)) return;
  const mobile = window.matchMedia('(max-width:760px)');
  let heroVisible = true, contactVisible = false, scrollingDown = false, lastY = window.scrollY;
  const update = () => {
    const banner = $('#cookieConsent');
    const typing = !!document.activeElement?.closest?.('input, select, textarea');
    const blocked = !mobile.matches || heroVisible || contactVisible || scrollingDown || typing ||
      document.body.classList.contains('nav-open') || document.body.classList.contains('service-preview-open') ||
      document.body.classList.contains('gallery-open') || (banner && !banner.hidden);
    cta.classList.toggle('is-visible', !blocked);
  };
  new IntersectionObserver(([entry]) => { heroVisible = entry.isIntersecting; update(); }, { rootMargin:'0px 0px -40% 0px' }).observe(hero);
  new IntersectionObserver(([entry]) => { contactVisible = entry.isIntersecting; update(); }).observe(contact);
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if(Math.abs(y - lastY) < 8) return;
    scrollingDown = y > lastY; lastY = y; update();
  }, { passive:true });
  document.addEventListener('focusin', update);
  document.addEventListener('focusout', () => setTimeout(update, 60));
  mobile.addEventListener?.('change', update);
  const watch = new MutationObserver(update);
  watch.observe(document.body, { attributes:true, attributeFilter:['class'] });
  if($('#cookieConsent')) watch.observe($('#cookieConsent'), { attributes:true, attributeFilter:['hidden'] });
  update();
})();

// Hero: prezentacja wybranych realizacji — losowe pierwsze zdjęcie (skrypt w hero), zmiana co 6 s, przenikanie 1 s,
// licznik, ręczna zmiana, pauza, otwarcie galerii bieżącej realizacji. Kolejne zdjęcie pobierane z wyprzedzeniem;
// rotacja zatrzymana poza ekranem, w nieaktywnej karcie i przy prefers-reduced-motion (wtedy tylko ręcznie).
(() => {
  const H = window.LN_HERO;
  const hero = $('#start');
  const show = $('#heroShow');
  if(!H || !hero || !show || !H.slides?.length) return;
  const layers = [$('#heroSlideA'), $('#heroSlideB')];
  const nameEl = $('#heroProjectName'), countEl = $('#heroCount'), toggle = $('#heroToggle');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const total = H.slides.length;
  const pad = n => String(n).padStart(2, '0');
  let index = H.index, front = 0, busy = false, inView = true, timer = null, prepTimer = null;
  let paused = reduceMotion.matches;

  const openEl = $('#heroProject .hero__projectOpen');
  const label = manual => {
    nameEl.textContent = H.slides[index].t;
    // Slajd bez przypisanej realizacji (oryginalne zdjęcie hero): przycisk prowadzi do listy realizacji.
    if(openEl) openEl.textContent = H.slides[index].s ? ' — otwórz galerię' : ' — przejdź do listy realizacji';
    countEl.textContent = `${pad(index + 1)} / ${pad(total)}`;
    countEl.setAttribute('aria-live', manual ? 'polite' : 'off');
  };
  const prepare = target => {
    const back = layers[1 - front];
    if(back.dataset.slide === String(target)) return;
    back.dataset.slide = String(target);
    H.set(back, H.slides[target]);
  };
  const stop = () => { clearTimeout(timer); clearTimeout(prepTimer); hero.classList.remove('is-running'); };
  const schedule = () => {
    stop();
    if(paused || !inView || document.hidden || total < 2) return;
    void hero.offsetWidth;
    hero.classList.add('is-running');
    prepTimer = setTimeout(() => prepare((index + 1) % total), 2000);
    timer = setTimeout(() => go(index + 1, false), 6000);
  };
  const go = (target, manual) => {
    target = (target + total) % total;
    if(busy || target === index) return;
    busy = true;
    stop();
    prepare(target);
    const back = layers[1 - front];
    const reveal = () => {
      back.classList.add('is-active');
      layers[front].classList.remove('is-active');
      front = 1 - front;
      index = target;
      H.index = index;
      label(manual);
      busy = false;
      schedule();
    };
    const ready = back.complete && back.naturalWidth ? Promise.resolve() : new Promise(resolve => { back.addEventListener('load', resolve, { once:true }); back.addEventListener('error', resolve, { once:true }); });
    ready.then(() => (back.decode ? back.decode().catch(() => {}) : null)).then(reveal);
  };
  const setPaused = value => {
    paused = value;
    hero.classList.toggle('is-paused', paused);
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.setAttribute('aria-label', paused ? 'Wznów prezentację' : 'Zatrzymaj prezentację');
    schedule();
  };

  layers[0].dataset.slide = String(index);
  $('#heroPrev')?.addEventListener('click', () => go(index - 1, true));
  $('#heroNext')?.addEventListener('click', () => go(index + 1, true));
  toggle?.addEventListener('click', () => setPaused(!paused));
  $('#heroProject')?.addEventListener('click', () => {
    const slide = H.slides[index];
    if(!slide.s){ window.location.href = `${ROOT}realizacje/`; return; }
    const project = (site.projects || []).find(p => p.slug === slide.s);
    openProject(slide.s, project ? Math.max(0, project.images.indexOf(slide.i)) : 0);
  });
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; schedule(); }, { threshold:.25 }).observe(hero);
  document.addEventListener('visibilitychange', schedule);
  reduceMotion.addEventListener?.('change', event => setPaused(event.matches));
  setPaused(paused);
  label(false);
  // Pierwsza zmiana dopiero po wczytaniu strony — nic nie konkuruje z pierwszym zdjęciem.
  if(document.readyState !== 'complete') { stop(); window.addEventListener('load', schedule, { once:true }); }
})();
