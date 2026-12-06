function identifyDevice() {
  const userAgent = navigator.userAgent || '';
  const ipad = /iPad/i.test(userAgent)
    || (/Macintosh/i.test(userAgent) && navigator.maxTouchPoints > 1);
  const ios = ipad || /iPhone|iPod/i.test(userAgent);
  const android = /Android/i.test(userAgent) || navigator.userAgentData?.platform === 'Android';
  const phone = navigator.userAgentData?.mobile === true || /Mobile|iPhone|iPod|Windows Phone/i.test(userAgent);
  const tablet = ipad || /Tablet|Kindle|Silk|PlayBook/i.test(userAgent) || (android && !phone);
  return { desktop: !(ios || android || tablet || phone), tablet, ios };
}

function prioritizeFirstShelf(hero, firstShelf, downloadBar) {
  const firstPoster = firstShelf?.querySelector('.art');
  if (!firstPoster) return;

  const promotions = hero.querySelector('.hero-promotions');
  const mobileLayout = matchMedia('(max-width: 649px)');
  const targetPreviewHeight = 80;
  function updateLayout() {
    const promotionsBeforeShelf = promotions.parentElement === hero;
    // Measure the space the first card would have with the original content order.
    const posterTop = firstPoster.getBoundingClientRect().top + window.scrollY
      + (promotionsBeforeShelf ? 0 : promotions.getBoundingClientRect().height);
    const availableHeight = downloadBar.getBoundingClientRect().top - posterTop;
    const showShelfFirst = mobileLayout.matches && availableHeight < targetPreviewHeight;
    if (showShelfFirst && promotionsBeforeShelf) firstShelf.after(promotions);
    if (!showShelfFirst && !promotionsBeforeShelf) hero.append(promotions);
  }

  const observer = new ResizeObserver(updateLayout);
  observer.observe(hero);
  observer.observe(promotions);
  observer.observe(downloadBar);
  window.addEventListener('resize', updateLayout);
  updateLayout();
}

function showVisitorPage(gate) {
  const page = document.querySelector('#mobile-page');
  const content = page.content.cloneNode(true);
  const fallback = content.querySelector('#hero-fallback');
  const images = content.querySelectorAll('.hero-picture, .art img');

  for (const image of images) {
    const onError = () => {
      if (image.classList.contains('hero-picture')) {
        image.hidden = true;
        fallback.hidden = false;
      } else {
        image.classList.add('image-missing');
      }
    };
    image.addEventListener('error', onError);
  }

  for (const button of content.querySelectorAll('.arrow')) {
    const strip = button.closest('section').querySelector('.strip');
    button.addEventListener('click', () => {
      const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
      strip.scrollBy({ left: strip.clientWidth * 0.84, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  const downloadStatus = content.querySelector('#download-status');
  const hero = content.querySelector('.hero');
  const firstShelf = content.querySelector('.shelf');
  const downloadBar = content.querySelector('.fixed');
  let downloadStatusTimer;
  function clearDownloadStatus() {
    clearTimeout(downloadStatusTimer);
    downloadStatus.textContent = '';
  }
  for (const link of content.querySelectorAll('a.cover-link, a.tile, a#download')) {
    link.addEventListener('click', () => {
      clearTimeout(downloadStatusTimer);
      downloadStatus.textContent = 'Ouverture du lien de téléchargement…';
      downloadStatusTimer = setTimeout(clearDownloadStatus, 5000);
    });
  }
  window.addEventListener('pageshow', clearDownloadStatus);

  gate.replaceWith(content);
  page.remove();
  prioritizeFirstShelf(hero, firstShelf, downloadBar);
}

const gate = document.querySelector('#device-gate');
const settings = gate.dataset;
const device = identifyDevice();

if (settings.blockF12 === 'true') {
  window.addEventListener('keydown', (event) => {
    if (event.key === 'F12' || event.code === 'F12') event.preventDefault();
  }, { capture: true });
}

const blocked = (device.desktop && settings.blockDesktop === 'true')
  || (device.tablet && settings.blockTablet === 'true')
  || (device.ios && settings.blockIos === 'true');
document.documentElement.dataset.visitDevice = device.desktop ? 'desktop' : device.tablet ? 'tablet' : 'phone';
document.documentElement.dataset.visitAllowed = String(!blocked);
if (!blocked) {
  showVisitorPage(gate);
} else if (device.desktop) {
  location.replace(new URL('revue.html', location.href).href);
} else {
  const notice = gate.content.cloneNode(true);
  document.title = notice.querySelector('.device-status').textContent;
  for (const image of notice.querySelectorAll('img[data-src]')) {
    image.src = image.dataset.src;
  }
  gate.replaceWith(notice);
}
