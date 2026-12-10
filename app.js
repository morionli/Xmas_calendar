const stage = document.querySelector('#stage');
const featureIntro = document.querySelector('.feature-intro');
const media = document.querySelector('#media');
const start = document.querySelector('#start');
const calendar = document.querySelector('#calendar');
const gift = document.querySelector('#gift');
const shop = document.querySelector('#shop');
const kidsStore = document.querySelector('#kids-shop');
const welcome = document.querySelector('#welcome');
const title = document.querySelector('#title-image');
const calendarTitle = document.querySelector('#calendar-title-image');
const calendarTitleText = document.querySelector('#calendar-title-text');
const wordmark = document.querySelector('#wordmark');
const assetToggle = document.querySelector('#asset-toggle');
const dialog = document.querySelector('#asset-dialog');

const clips = [
  ['welcome', 'Welcome Opening', 'welcome-opening.mp4'],
  ['idle', 'Idle Loop', 'idle-loop.mp4'],
  ['transition', 'Calendar Transition', 'transition.mp4'],
  ['calendar', 'Calendar Loop', 'calendar-loop.mp4'],
];
const videos = new Map();
let activeVideo;
let cancelScene = () => {};
let replacedAssets = false;

for (const [key, , filename] of clips) {
  const video = document.createElement('video');
  video.src = 'assets/' + filename;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.loop = key === 'idle' || key === 'calendar';
  video.addEventListener('error', () => { assetToggle.hidden = false; });
  media.append(video);
  videos.set(key, video);
}

calendarTitle.onload = () => { calendarTitle.hidden = false; calendarTitleText.hidden = true; };
calendarTitle.onerror = () => { calendarTitle.hidden = true; calendarTitleText.hidden = false; };
calendarTitle.src = 'assets/day-1.png';
title.onload = () => {
  title.hidden = false;
  wordmark.hidden = true;
};
title.onerror = () => {
  title.hidden = true;
  wordmark.hidden = false;
  assetToggle.hidden = false;
};
title.src = 'assets/title.png';

for (const [key, label, filename] of [...clips, ['title', 'Transparent Title PNG', 'title.png']]) {
  const row = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = key === 'title' ? 'image/png' : 'video/*';
  const target = videos.get(key) ?? title;
  let objectURL;
  input.addEventListener('change', () => {
    if (!input.files.length) return;
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = URL.createObjectURL(input.files[0]);
    target.src = objectURL;
    replacedAssets = true;
  });
  row.append(label, input);
  document.querySelector('#inputs').append(row);
}
assetToggle.onclick = () => dialog.showModal();
dialog.onclose = () => {
  if (replacedAssets) {
    replacedAssets = false;
    show('welcome');
  }
};

const doors = document.querySelector('#doors');
for (let day = 1; day <= 24; day++) {
  const door = document.createElement(day === 1 ? 'button' : 'span');
  door.className = 'door';
  door.textContent = day;
  door.setAttribute('aria-label', day === 1 ? 'Open Day 1' : 'Day ' + day + ', locked');
  doors.append(door);
}
const dayOne = doors.firstElementChild;

function switchVideo(next) {
  if (activeVideo === next) return;
  const previous = activeVideo;
  activeVideo = next;
  next?.classList.add('active');
  previous?.classList.remove('active');
  previous?.pause();
  stage.toggleAttribute('data-calendar-art', next === videos.get('calendar'));
}

function show(scene) {
  cancelScene();
  const controller = new AbortController();
  const options = { once: true, signal: controller.signal };
  let fallbackTimer;
  let loadTimer;
  let frameRequest;
  const video = videos.get(scene);
  cancelScene = () => {
    controller.abort();
    clearTimeout(fallbackTimer);
    clearTimeout(loadTimer);
    if (frameRequest !== undefined) video.cancelVideoFrameCallback(frameRequest);
  };

  const calendarPending = scene === 'calendar' && activeVideo !== video;
  const revealCalendar = () => {
    stage.dataset.scene = 'calendar';
    calendar.hidden = false;
  };
  if (!calendarPending) stage.dataset.scene = scene;
  welcome.hidden = scene !== 'welcome' && scene !== 'idle';
  start.hidden = scene !== 'idle';
  calendar.hidden = calendarPending || !['calendar', 'opening', 'gift'].includes(scene);
  calendar.inert = scene === 'gift';
  assetToggle.inert = scene === 'gift';
  featureIntro.inert = scene === 'gift';
  gift.hidden = scene !== 'gift';
  dayOne.disabled = scene === 'opening';
  dayOne.classList.toggle('opening', scene === 'opening');

  if (scene === 'opening') {
    const reveal = () => show('gift');
    dayOne.addEventListener('animationend', reveal, options);
    fallbackTimer = setTimeout(reveal, 550);
    return;
  }
  if (scene === 'gift') {
    shop.focus({ preventScroll: true });
    return;
  }

  if (scene === 'calendar' && !calendarPending) return;

  const nextScene = { welcome: 'idle', transition: 'calendar' }[scene];
  const duration = scene === 'welcome' ? 900 : 450;
  let fellBack = false;
  const fallback = () => {
    if (controller.signal.aborted || fellBack) return;
    clearTimeout(loadTimer);
    fellBack = true;
    video.pause();
    switchVideo();
    if (calendarPending) revealCalendar();
    if (nextScene) fallbackTimer = setTimeout(() => show(nextScene), duration);
  };

  if (video.error) {
    fallback();
    return;
  }
  if (video.readyState > 0) video.currentTime = 0;
  video.addEventListener('error', fallback, options);
  if (nextScene) video.addEventListener('ended', () => show(nextScene), options);
  loadTimer = setTimeout(fallback, 4500);
  const presentVideo = () => {
    if (controller.signal.aborted || fellBack) return;
    clearTimeout(loadTimer);
    switchVideo(video);
    if (calendarPending) revealCalendar();
  };
  video.play().then(() => {
    if (controller.signal.aborted || fellBack) return;
    if (typeof video.requestVideoFrameCallback === 'function') {
      frameRequest = video.requestVideoFrameCallback(presentVideo);
    } else {
      presentVideo();
    }
  }).catch(fallback);
}

start.onclick = () => show('transition');
dayOne.onclick = () => show('opening');
function returnToCalendar() {
  show('calendar');
  dayOne.focus();
}
gift.onclick = (event) => {
  if (event.target === gift) returnToCalendar();
};
gift.onkeydown = (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    returnToCalendar();
  } else if (event.key === 'Tab') {
    event.preventDefault();
    shop.focus();
  }
};

function syncShopRoute() {
  const shopping = location.hash === '#kids-shop';
  const wasShopping = !kidsStore.hidden;
  kidsStore.hidden = !shopping;
  stage.inert = shopping;
  if (shopping) {
    kidsStore.querySelector('h2').focus();
  } else if (wasShopping && stage.dataset.scene !== 'calendar') {
    returnToCalendar();
  }
}

window.addEventListener('hashchange', syncShopRoute);

const storeFilters = kidsStore.querySelectorAll('[data-filter]');
const products = kidsStore.querySelectorAll('[data-product]');
const bag = new Map();
for (const filter of storeFilters) {
  filter.onclick = () => {
    for (const option of storeFilters) option.setAttribute('aria-pressed', String(option === filter));
    for (const product of products) {
      product.hidden = filter.dataset.filter !== 'all' && product.dataset.category !== filter.dataset.filter;
    }
  };
}
for (const product of products) {
  product.querySelector('button').onclick = () => {
    const name = product.dataset.product;
    bag.set(name, (bag.get(name) ?? 0) + 1);
    const items = [...bag].map(([productName, quantity]) => {
      const item = document.createElement('li');
      item.textContent = quantity + ' × ' + productName;
      return item;
    });
    document.querySelector('#bag-items').replaceChildren(...items);
    document.querySelector('#bag-count').textContent = [...bag.values()].reduce((sum, quantity) => sum + quantity, 0);
    document.querySelector('#bag-empty').hidden = true;
    document.querySelector('#bag-status').textContent = name + ' added to your bag. Quantity ' + bag.get(name) + '.';
  };
}
show('welcome');
syncShopRoute();
