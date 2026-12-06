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
} else {
  document.title = gate.querySelector('.device-status').textContent;
  if (!device.desktop) {
    gate.querySelector('#device-copy').textContent = 'Pour continuer, ouvrez cette même adresse dans le navigateur d’un appareil compatible.';
  }
  for (const image of gate.querySelectorAll('img[data-src]')) {
    image.src = image.dataset.src;
  }
}
