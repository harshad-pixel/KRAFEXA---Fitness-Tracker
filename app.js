// =============================================================
// -- Supabase setup --
// =============================================================

const SUPABASE_URL = 'https://ntxqwojhsaxubquhdfzi.supabase.co';
const SUPABASE_KEY = 'sb_publishable_hc960vuEjjelT7Dpef4YIw_UeCeP1QM';
const APP_NAME = 'KRAFEXA';
const SUPPORT_EMAIL = 'krafexa.fitnesstracker@gmail.com';

// supabase-js v2 UMD build exposes the factory on window.supabase.
// We name our client supabaseClient to avoid colliding with that global.
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// =============================================================
// -- Page & auth state --
// =============================================================

// Pages that require a logged-in session
var PROTECTED_PAGES = ['log', 'today', 'history', 'progress', 'profile'];

// Pages that are always public
var PUBLIC_PAGES = ['home', 'exercises', 'settings', 'help', 'privacy', 'terms'];

// All page keys known to the router
var PAGE_IDS = PUBLIC_PAGES.concat(PROTECTED_PAGES);

// The last public page the user was on — used when closing the auth popup
// without logging in, so we can send them back somewhere sensible.
var lastPublicPage = 'home';

// Currently signed-in Supabase user object, or null if logged out.
var currentUser = null;

// Unit preference key (stays in localStorage)
var UNIT_KEY = 'workoutUnit';

// null = Add mode; a uuid string = Edit mode
var editingId = null;

// Remember which page the user was on before entering edit mode
var previousPage = null;

// Current exercise input type: 'strength' | 'bodyweight' | 'timed' | 'cardio'
var currentSetType = 'strength';

// Tracks whether the user manually picked a type for the current form
var typeManuallyChosen = false;

// Tracks whether the user manually picked a category for the current form
var categoryManuallyChosen = false;

// In-memory cache of entries — updated after every successful Supabase call
// so startEdit() can look up an entry without an extra network round-trip.
var cachedEntries = [];
var lastTimeEntry = null;
var lastTimeDebounceTimer = null;
var lastTimeCopyNoticeTimer = null;
var entriesLoaded = false;
var entriesLoadFailed = false;
var settingsUnitSavedTimer = null;
var accountDeletionInProgress = false;
var accountDeletedNoticeTimer = null;
var helpSearchDebounceTimer = null;
var currentProfile = null;
var profileLoadedForUser = null;
var profileLoadToken = 0;
var profileUsernameTimer = null;
var profileUsernameRequest = 0;
var profileUsernameState = '';
var profileUsernamePending = false;
var profileWeightRows = [];
var profileWeightUnit = loadProfileWeightUnit();
var profileHeightUnit = localStorage.getItem('heightUnit') === 'ft' ? 'ft' : 'cm';
// Keep the stored centimetres unchanged when the display unit alone is toggled.
var profileHeightCanonicalCm = null;
var profileHeightTouched = false;
var profileSavedSnapshot = '';
var profileTouched = { display: false, username: false, dob: false, height: false };
var profileSubmitAttempted = false;
var profileSaveNoticeTimer = null;
var profileDeleteConfirmId = null;
var profileDeleteConfirmTimer = null;
var profileBackendUsernameError = '';
var profileBackendDobError = '';
var profileSignupUsernameErrorUserId = null;
var avatarUrlCache = new Map();
var avatarCacheGeneration = 0;
var avatarRenderTokens = new WeakMap();
var avatarRenderCounter = 0;
var profilePhotoNoticeTimer = null;
var profilePhotoRemoveTimer = null;
var profilePhotoRemoveConfirm = false;
var profileCropObjectUrls = [];
var profileCropPreviousFocus = null;
var profileCropPreviousBodyOverflow = '';
var profileCropPreviousMainOverflow = '';
var profileCropImageSize = { width: 0, height: 0 };
var profileCropScale = 1;
var profileCropZoom = 1;
var profileCropX = 0;
var profileCropY = 0;
var profileCropPointer = null;
var profilePhotoBusy = false;

// True when the page was opened from an email confirmation redirect link (not recovery)
var initialHash = location.hash.replace('#', '');
var pendingEmailConfirm =
  initialHash.indexOf('access_token=') === 0 &&
  initialHash.indexOf('type=recovery') === -1;

// True while the user is in the PASSWORD_RECOVERY flow setting a new password
var isRecoveryMode = false;

// Helper: returns true for Supabase auth redirect hashes (#access_token=... or #error=...)
function isAuthHash(hash) {
  return hash.indexOf('access_token=') === 0 || hash.indexOf('error=') === 0;
}

// Show a brief floating banner message (used after email confirmation redirects)
function showConfirmNotice(msg, isError) {
  var existing = document.getElementById('authNoticeBanner');
  if (existing) { existing.remove(); }

  var banner = document.createElement('div');
  banner.id = 'authNoticeBanner';
  banner.textContent = msg;
  banner.style.cssText =
    'position:fixed;top:4.25rem;right:1.5rem;z-index:400;' +
    'padding:0.75rem 1rem;border-radius:8px;font-size:0.875rem;font-weight:600;' +
    'box-shadow:0 4px 16px rgba(0,0,0,0.12);' +
    (isError
      ? 'background:#fff5f5;color:#c53030;border:1px solid #fed7d7;'
      : 'background:#ebf8ff;color:#2b6cb0;border:1px solid #bee3f8;');
  document.body.appendChild(banner);

  setTimeout(function () {
    if (banner.parentNode) { banner.remove(); }
  }, 5000);
}

// =============================================================
// -- Navigation --
// =============================================================

// Show the requested page, hide all others, update the sidebar highlight
// and URL hash. If the page is protected and the user is logged out,
// open the auth popup instead (page content stays hidden).
function navigateTo(page) {
  // Ignore Supabase auth redirect hashes so they aren't treated as page names
  if (isAuthHash(page)) {
    return;
  }

  // An empty route opens Home; unknown routes keep the existing safe fallback.
  if (!page) {
    page = 'home';
  } else if (PAGE_IDS.indexOf(page) === -1) {
    page = 'exercises';
  }

  // If the requested page is protected and there is no session, intercept:
  // remember which page was asked for, open the auth popup, and stop here.
  if (PROTECTED_PAGES.indexOf(page) !== -1 && !currentUser) {
    openAuthModal(page);
    return;
  }

  // Track the last public page so the popup close button can return there
  if (PUBLIC_PAGES.indexOf(page) !== -1) {
    lastPublicPage = page;
  }

  // Navigating away from #log while editing cancels the edit cleanly
  if (page !== 'log' && editingId !== null) {
    cancelEdit(false);
  }

  // Show only the target section
  PAGE_IDS.forEach(function (id) {
    var section = document.getElementById('page-' + id);
    if (!section) { return; }
    if (id === page) {
      section.removeAttribute('hidden');
    } else {
      section.setAttribute('hidden', '');
    }
  });

  // Highlight the matching sidebar link and mobile bottom-nav link
  document.querySelectorAll('.sidebar-link, .bottom-nav-link').forEach(function (link) {
    link.classList.toggle('active', link.dataset.page === page);
  });

  if (page === 'settings') { renderSettings(currentUser); }
  if (page === 'home') { renderHome(); }
  if (page === 'profile') { renderProfile(currentUser); }

  document.getElementById('mainContent').scrollTop = 0;

  // Keep the URL hash in sync (no extra history entry)
  if (location.hash !== '#' + page) {
    history.replaceState(null, '', '#' + page);
  }
}

// Handle browser back/forward and direct hash edits
window.addEventListener('hashchange', function () {
  var h = location.hash.replace('#', '');
  if (isAuthHash(h)) { return; }
  navigateTo(h);
});

// =============================================================
// -- Top-bar: login button vs. profile dropdown --
// =============================================================

// Update the top-bar right corner to reflect auth state.
// Logged out: show "Log in" button, hide profile.
// Logged in:  hide "Log in" button, show profile with email.
function updateTopBar(user) {
  var loginBtn       = document.getElementById('topbarLoginBtn');
  var profileBtn     = document.getElementById('profileBtn');
  var profileDropdown = document.getElementById('profileDropdown');

  if (user) {
    loginBtn.hidden    = true;
    profileBtn.hidden  = false;
    document.getElementById('userEmail').textContent = user.email;
  } else {
    loginBtn.hidden    = false;
    profileBtn.hidden  = true;
    // Make sure the dropdown is closed too
    profileDropdown.hidden = true;
    profileBtn.setAttribute('aria-expanded', 'false');
  }
}

function syncSettingsUnitToggle() {
  var unit = loadUnit();
  document.querySelectorAll('#settingsUnitToggle .log-seg-btn').forEach(function (btn) {
    var active = btn.dataset.value === unit;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function updateSettingsExportState() {
  var csvButton = document.getElementById('settingsExportCsv');
  var jsonButton = document.getElementById('settingsExportJson');
  var state = document.getElementById('settingsExportState');
  var loading = document.getElementById('settingsExportLoading');
  var enabled = Boolean(currentUser && entriesLoaded && !entriesLoadFailed && cachedEntries.length);

  csvButton.disabled = !enabled;
  jsonButton.disabled = !enabled;
  loading.hidden = !currentUser || entriesLoaded || entriesLoadFailed;
  state.hidden = true;
  state.textContent = '';

  if (!currentUser) { return; }
  if (entriesLoadFailed) {
    state.textContent = 'Could not load your workouts. Please try again.';
    state.hidden = false;
  } else if (entriesLoaded && cachedEntries.length === 0) {
    state.textContent = 'Nothing to export yet.';
    state.hidden = false;
  }
}

function resetSettingsPasswordForm() {
  var form = document.getElementById('settingsPasswordForm');
  if (!form) { return; }
  form.reset();
  form.hidden = true;
  document.getElementById('settingsChangePassword').textContent = 'Change password';
  document.getElementById('settingsChangePassword').setAttribute('aria-expanded', 'false');
  document.getElementById('settingsPasswordMessage').textContent = '';
  document.getElementById('settingsPasswordMessage').hidden = true;
  document.getElementById('settingsNewPassword').type = 'password';
  document.getElementById('settingsConfirmPassword').type = 'password';
  document.getElementById('settingsPasswordSubmit').disabled = false;
  document.getElementById('settingsPasswordSubmit').textContent = 'Update password';
  document.getElementById('settingsNewPasswordToggle').textContent = 'Show';
  document.getElementById('settingsConfirmPasswordToggle').textContent = 'Show';
  document.getElementById('settingsNewPasswordToggle').setAttribute('aria-label', 'Show password');
  document.getElementById('settingsConfirmPasswordToggle').setAttribute('aria-label', 'Show password');
}

function clearAccountDeletePanel() {
  var panel = document.getElementById('settingsDeletePanel');
  var toggle = document.getElementById('settingsDeleteAccountToggle');
  var password = document.getElementById('settingsDeletePassword');
  var passwordToggle = document.getElementById('settingsDeletePasswordToggle');
  var confirmButton = document.getElementById('settingsDeleteConfirm');
  var cancelButton = document.getElementById('settingsDeleteCancel');
  var message = document.getElementById('settingsDeleteMessage');

  panel.hidden = true;
  toggle.setAttribute('aria-expanded', 'false');
  toggle.disabled = false;
  document.getElementById('settingsDeleteConfirmText').value = '';
  password.value = '';
  password.type = 'password';
  passwordToggle.textContent = 'Show';
  passwordToggle.setAttribute('aria-label', 'Show password');
  passwordToggle.disabled = false;
  confirmButton.disabled = true;
  confirmButton.textContent = 'Delete account permanently';
  cancelButton.disabled = false;
  message.textContent = '';
  message.hidden = true;
}

function setAccountDeleteBusy(busy) {
  var toggle = document.getElementById('settingsDeleteAccountToggle');
  var confirmButton = document.getElementById('settingsDeleteConfirm');
  var cancelButton = document.getElementById('settingsDeleteCancel');
  var passwordToggle = document.getElementById('settingsDeletePasswordToggle');

  toggle.disabled = busy;
  cancelButton.disabled = busy;
  passwordToggle.disabled = busy;
  confirmButton.disabled = busy || document.getElementById('settingsDeleteConfirmText').value !== 'DELETE';
  confirmButton.textContent = busy ? 'Deleting...' : 'Delete account permanently';
}

function showAccountDeletedNotice() {
  var existing = document.getElementById('accountDeletedBanner');
  if (existing) { existing.remove(); }
  if (accountDeletedNoticeTimer) { clearTimeout(accountDeletedNoticeTimer); }

  var banner = document.createElement('div');
  banner.id = 'accountDeletedBanner';
  banner.className = 'account-deleted-banner';
  banner.setAttribute('role', 'status');
  var message = document.createElement('span');
  message.textContent = 'Your account and all your data were deleted.';
  var closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', 'Close notification');
  closeButton.textContent = '\u00D7';
  closeButton.addEventListener('click', function () {
    if (banner.parentNode) { banner.remove(); }
    if (accountDeletedNoticeTimer) { clearTimeout(accountDeletedNoticeTimer); }
  });
  banner.appendChild(message);
  banner.appendChild(closeButton);
  document.body.appendChild(banner);

  accountDeletedNoticeTimer = setTimeout(function () {
    if (banner.parentNode) { banner.remove(); }
  }, 5000);
}

function renderSettings(user) {
  var isLoggedIn = Boolean(user);
  document.getElementById('settingsPrivateSections').hidden = !isLoggedIn;
  document.getElementById('settingsSignedOutCard').hidden = isLoggedIn;
  document.getElementById('settingsEmail').value = isLoggedIn ? (user.email || '') : '';
  syncSettingsUnitToggle();
  updateSettingsExportState();

  if (!isLoggedIn) {
    resetSettingsPasswordForm();
    clearAccountDeletePanel();
    var success = document.getElementById('settingsPasswordSuccess');
    success.textContent = '';
    success.hidden = true;
  }
}

function loadProfileWeightUnit() {
  return localStorage.getItem(UNIT_KEY) === 'lbs' ? 'lbs' : 'kg';
}

function localDateString(date) {
  return date.getFullYear() + '-' +
    String(date.getMonth() + 1).padStart(2, '0') + '-' +
    String(date.getDate()).padStart(2, '0');
}

function parseProfileDate(value) {
  // Parse local date components directly so YYYY-MM-DD never shifts by timezone.
  var parts = String(value || '').split('-');
  if (parts.length !== 3 || !/^\d{4}$/.test(parts[0]) ||
      !/^\d{2}$/.test(parts[1]) || !/^\d{2}$/.test(parts[2])) { return null; }
  var year = Number(parts[0]);
  var month = Number(parts[1]);
  var day = Number(parts[2]);
  var date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? date : null;
}

function formatProfileDate(value) {
  var date = parseProfileDate(value);
  return date ? date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '';
}

function profileAge(value) {
  var birthday = parseProfileDate(value);
  if (!birthday) { return null; }
  var today = new Date();
  var age = today.getFullYear() - birthday.getFullYear();
  if (today.getMonth() < birthday.getMonth() ||
      (today.getMonth() === birthday.getMonth() && today.getDate() < birthday.getDate())) { age -= 1; }
  return age;
}

function profileUsernameIsValid(value) {
  return /^[a-z0-9_]{3,20}$/.test(value);
}

function setProfileError(id, text) {
  var element = document.getElementById(id);
  element.textContent = text || '';
  element.hidden = !text;
}

function profileHeightCm() {
  if (!profileHeightTouched) { return profileHeightCanonicalCm; }
  if (profileHeightUnit === 'cm') {
    var cmValue = document.getElementById('profileHeightCm').value;
    return cmValue === '' ? null : Number(cmValue);
  }
  var feetValue = document.getElementById('profileHeightFt').value;
  var inchesValue = document.getElementById('profileHeightIn').value;
  if (feetValue === '' && inchesValue === '') { return null; }
  return (Number(feetValue || 0) * 12 + Number(inchesValue || 0)) * 2.54;
}

function collectProfileForm() {
  var height = profileHeightCm();
  var goal = document.querySelector('#profileGoalChips button.active');
  var experience = document.querySelector('#profileExperience button.active');
  return {
    display_name: document.getElementById('profileDisplayName').value.trim(),
    username: document.getElementById('profileUsername').value.trim(),
    date_of_birth: document.getElementById('profileDob').value || null,
    height_cm: height === null ? null : Math.round(height * 10) / 10,
    gender: document.getElementById('profileGender').value || null,
    goal: goal ? goal.dataset.value : null,
    experience: experience ? experience.dataset.value : null
  };
}

function profileSnapshot(values) {
  return JSON.stringify(values);
}

function updateProfilePreview() {
  var name = document.getElementById('profileDisplayName').value.trim();
  var username = document.getElementById('profileUsername').value.trim();
  var avatar = document.getElementById('profileAvatar');
  if (!currentProfile || !currentProfile.avatar_path) {
    renderAvatarInitials(avatar, {
      display_name: name,
      username: username,
      user_id: currentUser ? currentUser.id : null
    }, 72);
  }
  document.getElementById('profileDisplayPreview').textContent = name || username || 'Your profile';
  document.getElementById('profileUsernamePreview').textContent = username ? '@' + username : '';
}

function getProfileInitials(profile) {
  var name = profile && typeof profile.display_name === 'string' ? profile.display_name.trim() : '';
  var words = name.split(/\s+/).filter(Boolean);
  if (words.length > 1) { return (words[0].charAt(0) + words[1].charAt(0)).toUpperCase(); }
  var username = profile && typeof profile.username === 'string' ? profile.username.trim() : '';
  var email = currentUser && currentUser.email ? currentUser.email : '';
  return (name || username || email).charAt(0).toUpperCase();
}

async function getAvatarUrl(path, refresh) {
  var cached = avatarUrlCache.get(path);
  if (!refresh && cached && Date.now() < cached.expiresAt - 300000) {
    return cached.url;
  }
  var generation = avatarCacheGeneration;
  var result = await supabaseClient.storage.from('avatars').createSignedUrl(path, 3600);
  if (result.error || !result.data || !result.data.signedUrl) {
    throw new Error('avatar-url-failed');
  }
  var entry = { url: result.data.signedUrl, expiresAt: Date.now() + 3600000 };
  if (generation === avatarCacheGeneration) { avatarUrlCache.set(path, entry); }
  return entry.url;
}

function renderAvatarInitials(element, profile, sizePx) {
  avatarRenderTokens.set(element, ++avatarRenderCounter);
  element.replaceChildren();
  element.style.width = sizePx + 'px';
  element.style.height = sizePx + 'px';
  element.style.flexBasis = sizePx + 'px';
  element.textContent = getProfileInitials(profile);
  element.classList.remove('has-photo');
  element.setAttribute('aria-label', 'Choose profile photo');
}

function renderAvatar(element, profile, sizePx) {
  var size = Number(sizePx) || 72;
  renderAvatarInitials(element, profile, size);
  var token = avatarRenderTokens.get(element);
  var path = profile && typeof profile.avatar_path === 'string' ? profile.avatar_path : '';
  var userId = profile && profile.user_id;
  if (!path || !userId || path.indexOf(userId + '/') !== 0) { return; }

  async function setImage(refresh) {
    try {
      var url = await getAvatarUrl(path, refresh);
      if (avatarRenderTokens.get(element) !== token) { return; }
      var image = document.createElement('img');
      image.alt = 'Profile photo';
      image.width = size;
      image.height = size;
      image.style.width = size + 'px';
      image.style.height = size + 'px';
      image.style.objectFit = 'cover';
      image.loading = 'lazy';
      image.referrerPolicy = 'no-referrer';
      image.addEventListener('error', function () {
        if (avatarRenderTokens.get(element) !== token) { return; }
        if (!refresh) {
          setImage(true);
        } else {
          renderAvatarInitials(element, profile, size);
        }
      }, { once: true });
      image.src = url;
      element.replaceChildren(image);
      element.classList.add('has-photo');
    } catch (error) {
      if (avatarRenderTokens.get(element) === token) {
        renderAvatarInitials(element, profile, size);
      }
    }
  }
  setImage(false);
}

function updateProfilePhotoControls() {
  var hasProfile = Boolean(currentUser && currentProfile &&
    currentProfile.user_id === currentUser.id);
  var hasPhoto = Boolean(hasProfile && currentProfile.avatar_path);
  var disabled = !hasProfile || profilePhotoBusy;
  document.getElementById('profilePhotoChange').textContent = hasPhoto ? 'Change photo' : 'Add photo';
  document.getElementById('profilePhotoChange').disabled = disabled;
  document.getElementById('profileAvatar').disabled = disabled;
  document.getElementById('profileAvatar').setAttribute('aria-label',
    hasPhoto ? 'Change profile photo' : 'Add profile photo');
  document.getElementById('profilePhotoRemove').hidden = !hasPhoto;
  document.getElementById('profilePhotoRemove').disabled = disabled;
  document.getElementById('profilePhotoRemove').textContent =
    profilePhotoRemoveConfirm ? 'Tap again to confirm' : 'Remove photo';
  document.getElementById('profilePhotoRowHint').hidden = hasProfile;
}

function setProfilePhotoNotice(text, isError) {
  var notice = document.getElementById('profilePhotoNotice');
  if (profilePhotoNoticeTimer) { clearTimeout(profilePhotoNoticeTimer); }
  notice.textContent = text;
  notice.hidden = !text;
  notice.classList.toggle('is-error', Boolean(isError));
  if (text && text !== 'Uploading...' && text !== 'Removing...') {
    profilePhotoNoticeTimer = setTimeout(function () {
      notice.textContent = '';
      notice.hidden = true;
      profilePhotoNoticeTimer = null;
    }, 2000);
  }
}

function rememberProfileCropUrl(url) {
  profileCropObjectUrls.push(url);
  return url;
}

function loadProfilePhotoImage(url) {
  return new Promise(function (resolve, reject) {
    var image = new Image();
    image.onload = function () { resolve(image); };
    image.onerror = function () { reject(new Error('photo-decode-failed')); };
    image.src = url;
  });
}

function canvasToBlob(canvas, type, quality) {
  return new Promise(function (resolve) {
    canvas.toBlob(resolve, type, quality);
  });
}

async function decodeProfilePhoto(file) {
  if (typeof createImageBitmap === 'function') {
    var bitmap = null;
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      var normalized = document.createElement('canvas');
      normalized.width = bitmap.width;
      normalized.height = bitmap.height;
      normalized.getContext('2d').drawImage(bitmap, 0, 0);
      var preview = await canvasToBlob(normalized, 'image/png');
      if (!preview) { throw new Error('photo-decode-failed'); }
      var previewUrl = rememberProfileCropUrl(URL.createObjectURL(preview));
      return await loadProfilePhotoImage(previewUrl);
    } catch (error) {
      var fallbackUrl = rememberProfileCropUrl(URL.createObjectURL(file));
      return loadProfilePhotoImage(fallbackUrl);
    } finally {
      if (bitmap && typeof bitmap.close === 'function') { bitmap.close(); }
    }
  }
  var fallbackUrl = rememberProfileCropUrl(URL.createObjectURL(file));
  return loadProfilePhotoImage(fallbackUrl);
}

function positionProfileCropImage() {
  var image = document.getElementById('profileCropImage');
  var area = document.getElementById('profileCropArea');
  var side = area.clientWidth;
  var width = profileCropImageSize.width * profileCropScale * profileCropZoom;
  var height = profileCropImageSize.height * profileCropScale * profileCropZoom;
  profileCropX = Math.min(0, Math.max(side - width, profileCropX));
  profileCropY = Math.min(0, Math.max(side - height, profileCropY));
  image.style.width = width + 'px';
  image.style.height = height + 'px';
  image.style.left = profileCropX + 'px';
  image.style.top = profileCropY + 'px';
}

function closeProfileCrop() {
  var modal = document.getElementById('profileCropModal');
  if (modal.hidden) { return; }
  modal.hidden = true;
  document.getElementById('profileCropImage').removeAttribute('src');
  document.getElementById('profileCropError').textContent = '';
  document.getElementById('profileCropError').hidden = true;
  profileCropObjectUrls.forEach(function (url) { URL.revokeObjectURL(url); });
  profileCropObjectUrls = [];
  document.body.style.overflow = profileCropPreviousBodyOverflow;
  document.getElementById('mainContent').style.overflowY = profileCropPreviousMainOverflow;
  if (profileCropPreviousFocus && profileCropPreviousFocus.isConnected &&
      !profileCropPreviousFocus.disabled) {
    profileCropPreviousFocus.focus();
  }
  profileCropPreviousFocus = null;
}

async function openProfileCrop(file) {
  var userId = currentUser && currentUser.id;
  if (!userId) { return; }
  var image;
  try {
    image = await decodeProfilePhoto(file);
  } catch (error) {
    profileCropObjectUrls.forEach(function (url) { URL.revokeObjectURL(url); });
    profileCropObjectUrls = [];
    if (currentUser && currentUser.id === userId) {
      setProfilePhotoNotice("That image couldn't be read. Please try another.", true);
    }
    return;
  }
  if (!currentUser || currentUser.id !== userId) {
    profileCropObjectUrls.forEach(function (url) { URL.revokeObjectURL(url); });
    profileCropObjectUrls = [];
    return;
  }
  profileCropPreviousFocus = document.activeElement;
  profileCropImageSize = { width: image.naturalWidth, height: image.naturalHeight };
  var modal = document.getElementById('profileCropModal');
  profileCropPreviousBodyOverflow = document.body.style.overflow;
  profileCropPreviousMainOverflow = document.getElementById('mainContent').style.overflowY;
  document.body.style.overflow = 'hidden';
  document.getElementById('mainContent').style.overflowY = 'hidden';
  modal.hidden = false;
  var area = document.getElementById('profileCropArea');
  profileCropScale = Math.max(area.clientWidth / image.naturalWidth,
    area.clientHeight / image.naturalHeight);
  profileCropZoom = 1;
  profileCropX = (area.clientWidth - image.naturalWidth * profileCropScale) / 2;
  profileCropY = (area.clientHeight - image.naturalHeight * profileCropScale) / 2;
  document.getElementById('profileCropZoom').value = '1';
  document.getElementById('profileCropImage').src = image.src;
  positionProfileCropImage();
  document.getElementById('profileCropZoom').focus();
}

async function createCroppedProfilePhoto() {
  var area = document.getElementById('profileCropArea');
  var side = area.clientWidth;
  var sourceScale = profileCropScale * profileCropZoom;
  var sourceSide = side / sourceScale;
  var canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  var context = canvas.getContext('2d');
  context.drawImage(document.getElementById('profileCropImage'),
    -profileCropX / sourceScale, -profileCropY / sourceScale,
    sourceSide, sourceSide, 0, 0, 256, 256);
  var qualities = [0.85, 0.75, 0.65, 0.6];
  for (var index = 0; index < qualities.length; index += 1) {
    var blob = await canvasToBlob(canvas, 'image/jpeg', qualities[index]);
    if (blob && blob.size <= 400 * 1024) { return blob; }
  }
  throw new Error('photo-encode-failed');
}

async function uploadProfilePhoto(blob) {
  var user = currentUser;
  if (!user || !currentProfile || currentProfile.user_id !== user.id) {
    profilePhotoBusy = false;
    updateProfilePhotoControls();
    return;
  }
  var oldPath = currentProfile.avatar_path;
  var path = user.id + '/' + Date.now() + '.jpg';
  try {
    var upload = await supabaseClient.storage.from('avatars').upload(path, blob, {
      contentType: 'image/jpeg',
      upsert: false,
      cacheControl: '3600'
    });
    if (!currentUser || currentUser.id !== user.id) {
      try { await supabaseClient.storage.from('avatars').remove([path]); } catch (error) {}
      return;
    }
    if (upload.error) { throw new Error('avatar-upload-failed'); }
    var update = await supabaseClient.from('profiles')
      .update({ avatar_path: path }).eq('user_id', user.id).select('user_id').maybeSingle();
    if (!currentUser || currentUser.id !== user.id) { return; }
    if (update.error || !update.data) {
      try { await supabaseClient.storage.from('avatars').remove([path]); } catch (error) {}
      throw new Error('avatar-profile-update-failed');
    }
    currentProfile.avatar_path = path;
    if (oldPath && oldPath !== path) {
      avatarUrlCache.delete(oldPath);
      try { await supabaseClient.storage.from('avatars').remove([oldPath]); } catch (error) {}
    }
    renderAvatar(document.getElementById('profileAvatar'), currentProfile, 72);
    setProfilePhotoNotice('Photo updated', false);
  } catch (error) {
    if (currentUser && currentUser.id === user.id) {
      setProfilePhotoNotice('Could not update your photo. Please try again.', true);
    }
  } finally {
    profilePhotoBusy = false;
    updateProfilePhotoControls();
  }
}

async function removeProfilePhoto() {
  if (!currentUser || !currentProfile || currentProfile.user_id !== currentUser.id ||
      !currentProfile.avatar_path || profilePhotoBusy) { return; }
  var userId = currentUser.id;
  var path = currentProfile.avatar_path;
  profilePhotoBusy = true;
  profilePhotoRemoveConfirm = false;
  setProfilePhotoNotice('Removing...', false);
  updateProfilePhotoControls();
  try {
    var removal = await supabaseClient.storage.from('avatars').remove([path]);
    if (!currentUser || currentUser.id !== userId) { return; }
    if (removal.error) { throw new Error('avatar-remove-failed'); }
    var update = await supabaseClient.from('profiles')
      .update({ avatar_path: null }).eq('user_id', userId).select('user_id').maybeSingle();
    if (!currentUser || currentUser.id !== userId) { return; }
    if (update.error || !update.data) { throw new Error('avatar-profile-update-failed'); }
    currentProfile.avatar_path = null;
    avatarUrlCache.delete(path);
    renderAvatar(document.getElementById('profileAvatar'), currentProfile, 72);
    setProfilePhotoNotice('Photo removed', false);
  } catch (error) {
    if (currentUser && currentUser.id === userId) {
      setProfilePhotoNotice('Could not remove your photo. Please try again.', true);
    }
  } finally {
    profilePhotoBusy = false;
    updateProfilePhotoControls();
  }
}

function clearAvatarResources() {
  avatarCacheGeneration += 1;
  avatarUrlCache.clear();
  if (!document.getElementById('profileCropModal').hidden) { closeProfileCrop(); }
  profileCropObjectUrls.forEach(function (url) { URL.revokeObjectURL(url); });
  profileCropObjectUrls = [];
}

function syncProfileUnitButtons(container, value, dataName) {
  container.querySelectorAll('.log-seg-btn').forEach(function (button) {
    var active = button.dataset[dataName] === value;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function syncProfileHeightFields() {
  document.getElementById('profileHeightCmWrap').hidden = profileHeightUnit !== 'cm';
  document.getElementById('profileHeightFtWrap').hidden = profileHeightUnit !== 'ft';
  syncProfileUnitButtons(document.getElementById('profileHeightUnit'), profileHeightUnit, 'unit');
}

function setProfileHeightFromCm(value) {
  document.getElementById('profileHeightCm').value = value === null ? '' : String(value);
  if (value === null) {
    document.getElementById('profileHeightFt').value = '';
    document.getElementById('profileHeightIn').value = '';
    return;
  }
  var totalInches = value / 2.54;
  var feet = Math.floor(totalInches / 12);
  var inches = Math.round((totalInches - feet * 12) * 10) / 10;
  if (inches >= 12) { feet += 1; inches = 0; }
  document.getElementById('profileHeightFt').value = String(feet);
  document.getElementById('profileHeightIn').value = String(inches);
}

function updateProfileDob() {
  var age = profileAge(document.getElementById('profileDob').value);
  document.getElementById('profileAge').textContent = age === null ? '' : 'Age ' + age;
}

function updateProfileValidation() {
  var values = collectProfileForm();
  var displayError = !values.display_name ? 'Enter a display name.' :
    (values.display_name.length > 50 ? 'Display name must be 50 characters or fewer.' : '');
  var usernameError = !values.username ? 'Enter a username.' :
    (!profileUsernameIsValid(values.username) ?
      'Use 3-20 lowercase letters, numbers, or underscores.' : '');
  var age = values.date_of_birth ? profileAge(values.date_of_birth) : null;
  var dobError = values.date_of_birth && (!parseProfileDate(values.date_of_birth) || age < 18)
    ? 'You must be 18 or older.' : '';
  var rawHeight = profileHeightCm();
  var heightInput = profileHeightUnit === 'cm'
    ? document.getElementById('profileHeightCm')
    : document.getElementById('profileHeightFt');
  var heightInputInvalid = heightInput.validity.badInput ||
    (profileHeightUnit === 'ft' && document.getElementById('profileHeightIn').validity.badInput);
  var heightError = heightInputInvalid || (rawHeight !== null && (!Number.isFinite(rawHeight) || rawHeight < 50 || rawHeight > 260 ||
      (profileHeightUnit === 'cm' && !document.getElementById('profileHeightCm').validity.valid) ||
      (profileHeightUnit === 'ft' &&
        (!document.getElementById('profileHeightFt').validity.valid ||
         !document.getElementById('profileHeightIn').validity.valid))))
    ? 'Enter a height between 50 and 260 cm.' : '';
  setProfileError('profileDisplayError', (profileTouched.display || profileSubmitAttempted) ? displayError : '');
  var signupUsernameError = currentUser && profileSignupUsernameErrorUserId === currentUser.id
    ? 'Your chosen username was taken. Please choose another.' : '';
  setProfileError('profileUsernameError', signupUsernameError || profileBackendUsernameError ||
    ((profileTouched.username || profileSubmitAttempted) ? usernameError : ''));
  setProfileError('profileDobError', profileBackendDobError ||
    ((profileTouched.dob || profileSubmitAttempted) ? dobError : ''));
  setProfileError('profileHeightError',
    (profileTouched.height || profileSubmitAttempted) ? heightError : '');
  var valid = !displayError && !usernameError && !dobError && !heightError &&
    !profileBackendUsernameError && !profileBackendDobError &&
    !profileUsernamePending && profileUsernameState !== 'taken' && profileUsernameState !== 'error';
  var changed = profileSnapshot(values) !== profileSavedSnapshot;
  document.getElementById('profileSaveButton').disabled = !changed || !valid;
  updateProfilePreview();
  updateProfileDob();
  return { valid: valid, values: values };
}

function updateProfileUsernameFeedback() {
  var value = document.getElementById('profileUsername').value.trim();
  var valid = profileUsernameIsValid(value);
  var rules = document.getElementById('profileUsernameRules');
  rules.textContent = value ? (valid ? 'Username format looks good.' :
    'Use 3-20 lowercase letters, numbers, or underscores.') : '';
  rules.classList.toggle('is-valid', Boolean(value && valid));
  rules.classList.toggle('is-invalid', Boolean(value && !valid));
  var availability = document.getElementById('profileUsernameAvailability');
  availability.textContent = profileUsernameState === 'available' ? 'Available' :
    (profileUsernameState === 'taken' ? 'Already taken' :
      (profileUsernameState === 'error' ? 'Could not check username.' : ''));
  availability.classList.toggle('is-available', profileUsernameState === 'available');
  availability.classList.toggle('is-unavailable',
    profileUsernameState === 'taken' || profileUsernameState === 'error');
}

function checkProfileUsername() {
  var value = document.getElementById('profileUsername').value.trim();
  if (profileUsernameTimer) { clearTimeout(profileUsernameTimer); }
  profileUsernameRequest += 1;
  profileUsernamePending = false;
  if (!profileUsernameIsValid(value)) {
    profileUsernameState = '';
    updateProfileUsernameFeedback();
    updateProfileValidation();
    return;
  }
  if (currentProfile && value === currentProfile.username) {
    profileUsernameState = 'current';
    updateProfileUsernameFeedback();
    updateProfileValidation();
    return;
  }
  profileUsernamePending = true;
  profileUsernameState = '';
  updateProfileUsernameFeedback();
  updateProfileValidation();
  var request = profileUsernameRequest;
  profileUsernameTimer = setTimeout(async function () {
    try {
      var result = await supabaseClient.rpc('username_available', { name: value });
      if (request !== profileUsernameRequest || !currentUser || currentUser.id !== profileLoadedForUser) { return; }
      profileUsernameState = result.error ? 'error' : (result.data ? 'available' : 'taken');
    } catch (error) {
      if (request !== profileUsernameRequest) { return; }
      profileUsernameState = 'error';
    }
    profileUsernamePending = false;
    updateProfileUsernameFeedback();
    updateProfileValidation();
  }, 400);
}

function populateProfileForm(profile) {
  var saved = profile || {};
  var signupUsernameError = !profile && currentUser &&
    profileSignupUsernameErrorUserId === currentUser.id;
  document.getElementById('profileDisplayName').value = saved.display_name || '';
  document.getElementById('profileUsername').value = signupUsernameError ? '' : (saved.username || '');
  document.getElementById('profileDob').value = saved.date_of_birth || '';
  document.getElementById('profileGender').value = saved.gender || '';
  setProfileHeightFromCm(saved.height_cm === null || saved.height_cm === undefined ? null : Number(saved.height_cm));
  profileHeightCanonicalCm = saved.height_cm === null || saved.height_cm === undefined
    ? null : Math.round(Number(saved.height_cm) * 10) / 10;
  profileHeightTouched = false;
  document.querySelectorAll('#profileGoalChips button').forEach(function (button) {
    var active = button.dataset.value === saved.goal;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll('#profileExperience button').forEach(function (button) {
    var active = button.dataset.value === saved.experience;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  profileTouched = { display: false, username: Boolean(signupUsernameError), dob: false, height: false };
  profileSubmitAttempted = false;
  profileUsernameState = signupUsernameError ? '' : (saved.username ? 'current' : '');
  profileUsernamePending = false;
  profileBackendUsernameError = '';
  profileBackendDobError = '';
  profileSavedSnapshot = profileSnapshot(collectProfileForm());
  var maxBirthDate = new Date();
  maxBirthDate.setFullYear(maxBirthDate.getFullYear() - 18);
  document.getElementById('profileDob').max = localDateString(maxBirthDate);
  document.getElementById('profileWeightDate').value = localDateString(new Date());
  document.getElementById('profileWeightDate').max = localDateString(new Date());
  profileWeightUnit = loadProfileWeightUnit();
  syncProfileHeightFields();
  syncProfileWeightUnit();
  updateProfileUsernameFeedback();
  updateProfileValidation();
  renderAvatar(document.getElementById('profileAvatar'), currentProfile, 72);
  updateProfilePhotoControls();
  updateProfileWeights();
}

function renderProfile(user) {
  if (!user) { return; }
  document.getElementById('profileLoading').hidden = false;
  document.getElementById('profileErrorBanner').hidden = true;
  document.getElementById('profileContent').hidden = true;
  document.getElementById('profileWelcomeBanner').hidden = true;
  if (profileLoadedForUser === user.id) {
    document.getElementById('profileLoading').hidden = true;
    document.getElementById('profileContent').hidden = false;
    document.getElementById('profileWelcomeBanner').hidden = Boolean(currentProfile);
    return;
  }
  loadProfilePage(user.id);
}

async function loadProfilePage(userId) {
  var token = ++profileLoadToken;
  try {
    var results = await Promise.all([
      supabaseClient.from('profiles')
        .select('user_id, display_name, username, date_of_birth, height_cm, gender, goal, experience, avatar_path')
        .eq('user_id', userId).maybeSingle(),
      supabaseClient.from('body_weights')
        .select('id, entry_date, weight_kg')
        .eq('user_id', userId)
        .order('entry_date', { ascending: false })
        .limit(5)
    ]);
    if (token !== profileLoadToken || !currentUser || currentUser.id !== userId) { return; }
    if (results[0].error || results[1].error) { throw new Error('profile-load-failed'); }
    if (results[0].data) {
      currentProfile = results[0].data;
    } else if (!currentProfile || currentProfile.user_id !== userId) {
      currentProfile = null;
    }
    profileWeightRows = results[1].data || [];
    profileLoadedForUser = userId;
    populateProfileForm(currentProfile);
    document.getElementById('profileLoading').hidden = true;
    document.getElementById('profileContent').hidden = false;
    document.getElementById('profileWelcomeBanner').hidden = Boolean(currentProfile);
    if (!currentProfile) {
      document.getElementById('profileWelcomeBanner').textContent =
        'Welcome! Choose a display name and username to set up your profile.';
    }
  } catch (error) {
    if (token !== profileLoadToken || !currentUser || currentUser.id !== userId) { return; }
    document.getElementById('profileLoading').hidden = true;
    document.getElementById('profileErrorBanner').hidden = false;
  }
}

function resetProfileState() {
  profileLoadToken += 1;
  currentProfile = null;
  profileLoadedForUser = null;
  profileWeightRows = [];
  profileUsernameRequest += 1;
  profileUsernamePending = false;
  if (profileUsernameTimer) { clearTimeout(profileUsernameTimer); }
  if (profileDeleteConfirmTimer) { clearTimeout(profileDeleteConfirmTimer); }
  if (profileSaveNoticeTimer) { clearTimeout(profileSaveNoticeTimer); }
  if (profilePhotoNoticeTimer) { clearTimeout(profilePhotoNoticeTimer); }
  profileDeleteConfirmId = null;
  profileBackendUsernameError = '';
  profileBackendDobError = '';
  profileSignupUsernameErrorUserId = null;
  document.getElementById('profileLoading').hidden = true;
  document.getElementById('profileErrorBanner').hidden = true;
  document.getElementById('profileWelcomeBanner').hidden = true;
  document.getElementById('profileContent').hidden = true;
  document.getElementById('profileDisplayName').value = '';
  document.getElementById('profileUsername').value = '';
  document.getElementById('profileDob').value = '';
  document.getElementById('profileGender').value = '';
  document.getElementById('profileHeightCm').value = '';
  document.getElementById('profileHeightFt').value = '';
  document.getElementById('profileHeightIn').value = '';
  profileHeightCanonicalCm = null;
  profileHeightTouched = false;
  document.getElementById('profileWeightInput').value = '';
  document.getElementById('profileWeightDate').value = '';
  if (profilePhotoRemoveTimer) { clearTimeout(profilePhotoRemoveTimer); }
  profilePhotoRemoveTimer = null;
  profilePhotoRemoveConfirm = false;
  profilePhotoBusy = false;
  profilePhotoNoticeTimer = null;
  setProfilePhotoNotice('', false);
  renderAvatarInitials(document.getElementById('profileAvatar'), {
    display_name: '', username: '', user_id: currentUser ? currentUser.id : null
  }, 72);
  updateProfilePhotoControls();
  document.getElementById('profileWeightList').replaceChildren();
  document.getElementById('profileWeightLatest').replaceChildren();
  ['profileDisplayError', 'profileUsernameError', 'profileDobError', 'profileHeightError',
    'profileFormError', 'profileWeightError', 'profileSavedNotice'].forEach(function (id) {
    setProfileError(id, '');
  });
  profileSavedSnapshot = '';
  document.getElementById('profileSaveButton').disabled = true;
  document.getElementById('profileSaveButton').textContent = 'Save profile';
}

function syncProfileWeightUnit() {
  syncProfileUnitButtons(document.getElementById('profileWeightUnit'), profileWeightUnit, 'unit');
  var input = document.getElementById('profileWeightInput');
  input.min = profileWeightUnit === 'kg' ? '20' : '44';
  input.max = profileWeightUnit === 'kg' ? '500' : '1100';
  input.placeholder = profileWeightUnit === 'kg' ? 'e.g. 68.5' : 'e.g. 150';
  document.getElementById('profileWeightInputUnit').textContent = profileWeightUnit;
}

function formatProfileWeight(kg) {
  var value = Number(kg);
  if (profileWeightUnit === 'lbs') { value *= 2.20462; }
  return (Math.round(value * 10) / 10).toFixed(1);
}

function updateProfileWeights() {
  var latest = document.getElementById('profileWeightLatest');
  var list = document.getElementById('profileWeightList');
  latest.replaceChildren();
  list.replaceChildren();
  if (!profileWeightRows.length) {
    latest.textContent = 'No weight logged yet';
    list.textContent = 'No recent entries.';
    return;
  }
  var latestValue = document.createElement('strong');
  latestValue.className = 'profile-weight-number';
  latestValue.textContent = formatProfileWeight(profileWeightRows[0].weight_kg) + ' ' + profileWeightUnit;
  var latestDate = document.createElement('span');
  latestDate.className = 'profile-weight-date';
  latestDate.textContent = formatProfileDate(profileWeightRows[0].entry_date);
  latest.appendChild(latestValue);
  latest.appendChild(latestDate);
  profileWeightRows.forEach(function (entry) {
    var row = document.createElement('div');
    row.className = 'profile-weight-row';
    var date = document.createElement('span');
    date.textContent = formatProfileDate(entry.entry_date);
    var value = document.createElement('strong');
    value.textContent = formatProfileWeight(entry.weight_kg) + ' ' + profileWeightUnit;
    var remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'profile-delete-weight';
    remove.dataset.weightId = String(entry.id);
    remove.setAttribute('aria-label', 'Delete weight for ' + formatProfileDate(entry.entry_date));
    if (profileDeleteConfirmId === String(entry.id)) {
      remove.textContent = 'Tap again to confirm';
    } else {
      var icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      icon.setAttribute('width', '18');
      icon.setAttribute('height', '18');
      icon.setAttribute('viewBox', '0 0 24 24');
      icon.setAttribute('fill', 'none');
      icon.setAttribute('stroke', 'currentColor');
      icon.setAttribute('stroke-width', '2');
      icon.setAttribute('stroke-linecap', 'round');
      icon.setAttribute('stroke-linejoin', 'round');
      icon.setAttribute('aria-hidden', 'true');
      var lid = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      lid.setAttribute('d', 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6');
      var bars = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      bars.setAttribute('d', 'M10 11v5M14 11v5');
      icon.appendChild(lid);
      icon.appendChild(bars);
      remove.appendChild(icon);
    }
    row.appendChild(date);
    row.appendChild(value);
    row.appendChild(remove);
    list.appendChild(row);
  });
}

async function saveProfile() {
  profileSubmitAttempted = true;
  var validation = updateProfileValidation();
  if (!validation.valid) { return; }
  var button = document.getElementById('profileSaveButton');
  var payload = {
    user_id: currentUser.id,
    display_name: validation.values.display_name,
    username: validation.values.username,
    date_of_birth: validation.values.date_of_birth,
    height_cm: validation.values.height_cm,
    gender: validation.values.gender,
    goal: validation.values.goal,
    experience: validation.values.experience
  };
  button.disabled = true;
  button.textContent = 'Saving...';
  setProfileError('profileFormError', '');
  setProfileError('profileSavedNotice', '');
  try {
    var result = await supabaseClient.from('profiles').upsert(payload, { onConflict: 'user_id' });
    if (!currentUser || currentUser.id !== payload.user_id) { return; }
    if (result.error) {
      if (result.error.code === '23505') {
        profileUsernameState = 'taken';
        profileBackendUsernameError = 'That username is taken.';
        updateProfileUsernameFeedback();
      } else if (result.error.code === '23514' || /age|adult|18/i.test(result.error.message || '')) {
        profileBackendDobError = 'You must be 18 or older.';
      } else {
        setProfileError('profileFormError', 'Could not save your profile. Please try again.');
      }
      return;
    }
    currentProfile = {
      user_id: payload.user_id,
      display_name: payload.display_name,
      username: payload.username,
      date_of_birth: payload.date_of_birth,
      height_cm: payload.height_cm,
      gender: payload.gender,
      goal: payload.goal,
      experience: payload.experience,
      avatar_path: currentProfile && currentProfile.user_id === payload.user_id
        ? currentProfile.avatar_path || null : null
    };
    profileHeightCanonicalCm = payload.height_cm;
    profileHeightTouched = false;
    profileLoadedForUser = currentUser.id;
    profileUsernameState = 'current';
    profileBackendUsernameError = '';
    profileBackendDobError = '';
    profileSavedSnapshot = profileSnapshot(validation.values);
    document.getElementById('profileWelcomeBanner').hidden = true;
    setProfileError('profileSavedNotice', 'Profile saved');
    if (profileSaveNoticeTimer) { clearTimeout(profileSaveNoticeTimer); }
    profileSaveNoticeTimer = setTimeout(function () {
      setProfileError('profileSavedNotice', '');
    }, 2000);
    updateProfileUsernameFeedback();
    updateProfilePreview();
    renderAvatar(document.getElementById('profileAvatar'), currentProfile, 72);
    updateProfilePhotoControls();
  } catch (error) {
    setProfileError('profileFormError', 'Could not save your profile. Please try again.');
  } finally {
    button.textContent = 'Save profile';
    updateProfileValidation();
  }
}

async function refreshProfileWeights(userId) {
  var result = await supabaseClient.from('body_weights')
    .select('id, entry_date, weight_kg')
    .eq('user_id', userId)
    .order('entry_date', { ascending: false })
    .limit(5);
  if (result.error) { throw new Error('weight-load-failed'); }
  if (!currentUser || currentUser.id !== userId) { return; }
  profileWeightRows = result.data || [];
  updateProfileWeights();
}

async function addProfileWeight() {
  var userId = currentUser.id;
  var input = document.getElementById('profileWeightInput');
  var date = document.getElementById('profileWeightDate').value;
  var value = Number(input.value);
  var today = localDateString(new Date());
  setProfileError('profileWeightError', '');
  if (!input.value || !input.validity.valid || !Number.isFinite(value) ||
      !parseProfileDate(date) || date > today) {
    setProfileError('profileWeightError', 'Could not save your weight. Please try again.');
    return;
  }
  var kg = profileWeightUnit === 'lbs' ? value / 2.20462 : value;
  var button = document.getElementById('profileAddWeight');
  button.disabled = true;
  try {
    var result = await supabaseClient.from('body_weights')
      .upsert({ user_id: userId, entry_date: date, weight_kg: kg },
        { onConflict: 'user_id,entry_date' });
    if (!currentUser || currentUser.id !== userId) { return; }
    if (result.error) { throw new Error('weight-save-failed'); }
    input.value = '';
    await refreshProfileWeights(userId);
  } catch (error) {
    if (currentUser && currentUser.id === userId) {
      setProfileError('profileWeightError', 'Could not save your weight. Please try again.');
    }
  } finally {
    button.disabled = false;
  }
}

async function deleteProfileWeight(id) {
  if (profileDeleteConfirmId !== id) {
    profileDeleteConfirmId = id;
    if (profileDeleteConfirmTimer) { clearTimeout(profileDeleteConfirmTimer); }
    profileDeleteConfirmTimer = setTimeout(function () {
      profileDeleteConfirmId = null;
      updateProfileWeights();
    }, 3000);
    updateProfileWeights();
    return;
  }
  if (profileDeleteConfirmTimer) { clearTimeout(profileDeleteConfirmTimer); }
  profileDeleteConfirmId = null;
  var userId = currentUser.id;
  setProfileError('profileWeightError', '');
  try {
    var result = await supabaseClient.from('body_weights')
      .delete().eq('id', id).eq('user_id', userId);
    if (!currentUser || currentUser.id !== userId) { return; }
    if (result.error) { throw new Error('weight-delete-failed'); }
    await refreshProfileWeights(userId);
  } catch (error) {
    if (currentUser && currentUser.id === userId) {
      setProfileError('profileWeightError', 'Could not save your weight. Please try again.');
      updateProfileWeights();
    }
  }
}

document.getElementById('profileRetry').addEventListener('click', function () {
  if (!currentUser) { return; }
  profileLoadedForUser = null;
  renderProfile(currentUser);
});

function openProfilePhotoPicker() {
  if (!currentUser || !currentProfile || currentProfile.user_id !== currentUser.id || profilePhotoBusy) {
    return;
  }
  document.getElementById('profilePhotoInput').click();
}

document.getElementById('profileAvatar').addEventListener('click', openProfilePhotoPicker);
document.getElementById('profilePhotoChange').addEventListener('click', openProfilePhotoPicker);
document.getElementById('profilePhotoInput').addEventListener('change', function () {
  var file = this.files && this.files[0];
  this.value = '';
  if (!file) { return; }
  if (['image/jpeg', 'image/png', 'image/webp'].indexOf(file.type) === -1 ||
      file.size > 10 * 1024 * 1024) {
    setProfilePhotoNotice('Please choose a JPG, PNG or WebP image under 10 MB.', true);
    return;
  }
  setProfilePhotoNotice('', false);
  openProfileCrop(file);
});

document.getElementById('profilePhotoRemove').addEventListener('click', function () {
  if (!currentProfile || !currentProfile.avatar_path || profilePhotoBusy) { return; }
  if (!profilePhotoRemoveConfirm) {
    profilePhotoRemoveConfirm = true;
    updateProfilePhotoControls();
    if (profilePhotoRemoveTimer) { clearTimeout(profilePhotoRemoveTimer); }
    profilePhotoRemoveTimer = setTimeout(function () {
      profilePhotoRemoveConfirm = false;
      profilePhotoRemoveTimer = null;
      updateProfilePhotoControls();
    }, 3000);
    return;
  }
  if (profilePhotoRemoveTimer) { clearTimeout(profilePhotoRemoveTimer); }
  profilePhotoRemoveTimer = null;
  removeProfilePhoto();
});

document.getElementById('profileCropCancel').addEventListener('click', closeProfileCrop);
document.getElementById('profileCropModal').addEventListener('click', function (event) {
  if (event.target === this) { closeProfileCrop(); }
});
document.getElementById('profileCropZoom').addEventListener('input', function () {
  var area = document.getElementById('profileCropArea');
  var side = area.clientWidth;
  var oldWidth = profileCropImageSize.width * profileCropScale * profileCropZoom;
  var oldHeight = profileCropImageSize.height * profileCropScale * profileCropZoom;
  var centerX = (side / 2 - profileCropX) / oldWidth;
  var centerY = (side / 2 - profileCropY) / oldHeight;
  profileCropZoom = Number(this.value);
  var newWidth = profileCropImageSize.width * profileCropScale * profileCropZoom;
  var newHeight = profileCropImageSize.height * profileCropScale * profileCropZoom;
  profileCropX = side / 2 - centerX * newWidth;
  profileCropY = side / 2 - centerY * newHeight;
  positionProfileCropImage();
});
window.addEventListener('resize', function () {
  if (document.getElementById('profileCropModal').hidden || !profileCropImageSize.width) { return; }
  var area = document.getElementById('profileCropArea');
  profileCropScale = Math.max(area.clientWidth / profileCropImageSize.width,
    area.clientHeight / profileCropImageSize.height);
  profileCropX = (area.clientWidth -
    profileCropImageSize.width * profileCropScale * profileCropZoom) / 2;
  profileCropY = (area.clientHeight -
    profileCropImageSize.height * profileCropScale * profileCropZoom) / 2;
  positionProfileCropImage();
});
document.getElementById('profileCropArea').addEventListener('pointerdown', function (event) {
  if (event.button !== undefined && event.button !== 0) { return; }
  profileCropPointer = {
    id: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    cropX: profileCropX,
    cropY: profileCropY
  };
  this.setPointerCapture(event.pointerId);
});
document.getElementById('profileCropArea').addEventListener('pointermove', function (event) {
  if (!profileCropPointer || profileCropPointer.id !== event.pointerId) { return; }
  profileCropX = profileCropPointer.cropX + event.clientX - profileCropPointer.startX;
  profileCropY = profileCropPointer.cropY + event.clientY - profileCropPointer.startY;
  positionProfileCropImage();
});
document.getElementById('profileCropArea').addEventListener('pointerup', function (event) {
  if (profileCropPointer && profileCropPointer.id === event.pointerId) { profileCropPointer = null; }
});
document.getElementById('profileCropArea').addEventListener('pointercancel', function () {
  profileCropPointer = null;
});
document.getElementById('profileCropUse').addEventListener('click', async function () {
  var useButton = this;
  var cancelButton = document.getElementById('profileCropCancel');
  useButton.disabled = true;
  cancelButton.disabled = true;
  document.getElementById('profileCropError').textContent = '';
  document.getElementById('profileCropError').hidden = true;
  try {
    var blob = await createCroppedProfilePhoto();
    closeProfileCrop();
    profilePhotoBusy = true;
    setProfilePhotoNotice('Uploading...', false);
    updateProfilePhotoControls();
    await uploadProfilePhoto(blob);
  } catch (error) {
    useButton.disabled = false;
    cancelButton.disabled = false;
    var cropError = document.getElementById('profileCropError');
    cropError.textContent = 'Could not update your photo. Please try again.';
    cropError.hidden = false;
  }
});

document.addEventListener('keydown', function (event) {
  var modal = document.getElementById('profileCropModal');
  if (modal.hidden) { return; }
  if (event.key === 'Escape') {
    event.preventDefault();
    closeProfileCrop();
    return;
  }
  if (event.key !== 'Tab') { return; }
  var focusable = modal.querySelectorAll('button:not([disabled]), input:not([disabled])');
  var first = focusable[0];
  var last = focusable[focusable.length - 1];
  if (event.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
    event.preventDefault();
    first.focus();
  }
});

document.getElementById('profileDisplayName').addEventListener('input', function () {
  updateProfileValidation();
});
document.getElementById('profileDisplayName').addEventListener('blur', function () {
  profileTouched.display = true;
  updateProfileValidation();
});
document.getElementById('profileUsername').addEventListener('input', function () {
  this.value = this.value.toLowerCase();
  profileTouched.username = true;
  profileBackendUsernameError = '';
  if (currentUser && profileSignupUsernameErrorUserId === currentUser.id) {
    profileSignupUsernameErrorUserId = null;
  }
  checkProfileUsername();
});
document.getElementById('profileUsername').addEventListener('blur', function () {
  profileTouched.username = true;
  updateProfileValidation();
});
document.getElementById('profileDob').addEventListener('change', function () {
  profileTouched.dob = true;
  profileBackendDobError = '';
  updateProfileValidation();
});
function markProfileHeightChanged() {
  profileTouched.height = true;
  profileHeightTouched = true;
  updateProfileValidation();
}
document.getElementById('profileHeightCm').addEventListener('input', markProfileHeightChanged);
document.getElementById('profileHeightFt').addEventListener('input', markProfileHeightChanged);
document.getElementById('profileHeightIn').addEventListener('input', markProfileHeightChanged);
document.getElementById('profileGender').addEventListener('change', updateProfileValidation);

document.querySelectorAll('#profileHeightUnit .log-seg-btn').forEach(function (button) {
  button.addEventListener('click', function () {
    if (profileHeightUnit === this.dataset.unit) { return; }
    var height = profileHeightCm();
    profileHeightUnit = this.dataset.unit;
    localStorage.setItem('heightUnit', profileHeightUnit);
    setProfileHeightFromCm(height === null ? null : Math.round(height * 10) / 10);
    syncProfileHeightFields();
    updateProfileValidation();
  });
});

document.querySelectorAll('#profileGoalChips button, #profileExperience button').forEach(function (button) {
  button.addEventListener('click', function () {
    var group = this.parentNode;
    var wasActive = this.classList.contains('active');
    group.querySelectorAll('button').forEach(function (choice) {
      choice.classList.remove('active');
      choice.setAttribute('aria-pressed', 'false');
    });
    if (!wasActive) {
      this.classList.add('active');
      this.setAttribute('aria-pressed', 'true');
    }
    updateProfileValidation();
  });
});

document.getElementById('profileSaveButton').addEventListener('click', saveProfile);
document.querySelectorAll('#profileWeightUnit .log-seg-btn').forEach(function (button) {
  button.addEventListener('click', function () {
    profileWeightUnit = this.dataset.unit;
    document.getElementById('profileWeightInput').value = '';
    syncProfileWeightUnit();
    updateProfileWeights();
  });
});
document.getElementById('profileAddWeight').addEventListener('click', addProfileWeight);
document.getElementById('profileWeightList').addEventListener('click', function (event) {
  var button = event.target.closest('button[data-weight-id]');
  if (button) { deleteProfileWeight(button.dataset.weightId); }
});
document.getElementById('profileDropdownLink').addEventListener('click', function () {
  document.getElementById('profileDropdown').hidden = true;
  document.getElementById('profileBtn').setAttribute('aria-expanded', 'false');
});

function showSettingsUnitSaved() {
  var saved = document.getElementById('settingsUnitSaved');
  saved.textContent = 'Saved';
  saved.hidden = false;
  if (settingsUnitSavedTimer) { clearTimeout(settingsUnitSavedTimer); }
  settingsUnitSavedTimer = setTimeout(function () {
    saved.hidden = true;
    saved.textContent = '';
  }, 2000);
}

document.querySelectorAll('#settingsUnitToggle .log-seg-btn').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var unit = this.dataset.value;
    if (unit !== 'kg' && unit !== 'lbs') { return; }

    saveUnit(unit);
    document.getElementById('unit').value = unit;
    syncUnitToggle();
    progressUnit = unit;
    renderProgressPage(cachedEntries);
    syncSettingsUnitToggle();
    showSettingsUnitSaved();
  });
});

document.getElementById('settingsLoginBtn').addEventListener('click', function () {
  openAuthModal(null);
});

document.getElementById('homeLoginBtn').addEventListener('click', function () {
  openAuthModal(null);
});

document.getElementById('settingsChangePassword').addEventListener('click', function () {
  var form = document.getElementById('settingsPasswordForm');
  if (!form.hidden) {
    resetSettingsPasswordForm();
    return;
  }

  document.getElementById('settingsPasswordSuccess').hidden = true;
  document.getElementById('settingsPasswordSuccess').textContent = '';
  document.getElementById('settingsPasswordMessage').hidden = true;
  form.hidden = false;
  this.textContent = 'Cancel';
  this.setAttribute('aria-expanded', 'true');
  document.getElementById('settingsNewPassword').focus();
});

document.getElementById('settingsPasswordForm').addEventListener('submit', async function (event) {
  event.preventDefault();
  var message = document.getElementById('settingsPasswordMessage');
  var password = document.getElementById('settingsNewPassword').value;
  var confirmPassword = document.getElementById('settingsConfirmPassword').value;
  message.textContent = '';
  message.hidden = true;

  if (password.length < 10) {
    message.textContent = 'Password must be at least 10 characters.';
  } else if (!/[a-z]/.test(password)) {
    message.textContent = 'Password must include a lowercase letter.';
  } else if (!/[A-Z]/.test(password)) {
    message.textContent = 'Password must include an uppercase letter.';
  } else if (!/[0-9]/.test(password)) {
    message.textContent = 'Password must include a digit.';
  } else if (password !== confirmPassword) {
    message.textContent = 'Passwords do not match.';
  }

  if (message.textContent) {
    message.hidden = false;
    return;
  }

  var submitButton = document.getElementById('settingsPasswordSubmit');
  submitButton.disabled = true;
  submitButton.textContent = 'Updating…';
  var result = await supabaseClient.auth.updateUser({ password: password });
  submitButton.disabled = false;
  submitButton.textContent = 'Update password';

  if (result.error) {
    message.textContent = 'Could not update your password. Please try again.';
    message.hidden = false;
    return;
  }

  resetSettingsPasswordForm();
  var success = document.getElementById('settingsPasswordSuccess');
  success.textContent = 'Password updated.';
  success.hidden = false;
});

function getExportType(entry) {
  return (entry.sets && entry.sets[0] && entry.sets[0].kind) ? entry.sets[0].kind : 'strength';
}

function csvCell(value) {
  var cell = (value === undefined || value === null) ? '' : String(value);
  if (/^[=+\-@]/.test(cell)) { cell = "'" + cell; }
  return '"' + cell.replace(/"/g, '""') + '"';
}

function downloadSettingsExport(filename, content, mimeType) {
  var blob = new Blob([content], { type: mimeType });
  var url = URL.createObjectURL(blob);
  var link = document.createElement('a');
  link.className = 'settings-download-link';
  link.href = url;
  link.download = filename;
  link.textContent = 'Download export';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}

function exportWorkoutsCsv() {
  if (!entriesLoaded || cachedEntries.length === 0) { return; }
  var rows = [[
    'date', 'category', 'exercise', 'type', 'unit',
    'set_number', 'reps', 'weight', 'seconds', 'distance'
  ]];

  cachedEntries.forEach(function (entry) {
    (entry.sets || []).forEach(function (set, index) {
      rows.push([
        entry.date,
        entry.category,
        entry.exercise,
        getExportType(entry),
        entry.unit,
        index + 1,
        set.reps,
        set.weight,
        set.seconds,
        set.distance
      ]);
    });
  });

  var csv = rows.map(function (row) {
    return row.map(csvCell).join(',');
  }).join('\r\n');
  downloadSettingsExport('workouts-' + todayISO() + '.csv', csv, 'text/csv;charset=utf-8');
}

function exportWorkoutsJson() {
  if (!entriesLoaded || cachedEntries.length === 0) { return; }
  var entries = cachedEntries.map(function (entry) {
    return {
      entry_date: entry.date,
      category: entry.category,
      exercise: entry.exercise,
      unit: entry.unit,
      sets: entry.sets
    };
  });
  downloadSettingsExport(
    'workouts-' + todayISO() + '.json',
    JSON.stringify(entries, null, 2),
    'application/json'
  );
}

document.getElementById('settingsExportCsv').addEventListener('click', exportWorkoutsCsv);
document.getElementById('settingsExportJson').addEventListener('click', exportWorkoutsJson);

document.getElementById('settingsDeleteExportLink').addEventListener('click', function (event) {
  event.preventDefault();
  document.getElementById('settingsExportActions').scrollIntoView({ behavior: 'smooth', block: 'center' });
});

document.getElementById('settingsDeleteAccountToggle').addEventListener('click', function () {
  var panel = document.getElementById('settingsDeletePanel');
  panel.hidden = false;
  document.getElementById('settingsDeleteMessage').textContent = '';
  document.getElementById('settingsDeleteMessage').hidden = true;
  this.setAttribute('aria-expanded', 'true');
  document.getElementById('settingsDeleteConfirmText').focus();
});

document.getElementById('settingsDeleteConfirmText').addEventListener('input', function () {
  document.getElementById('settingsDeleteConfirm').disabled =
    accountDeletionInProgress || this.value !== 'DELETE';
});

document.getElementById('settingsDeleteCancel').addEventListener('click', clearAccountDeletePanel);

document.getElementById('settingsDeleteConfirm').addEventListener('click', async function () {
  var confirmText = document.getElementById('settingsDeleteConfirmText');
  var password = document.getElementById('settingsDeletePassword').value;
  var message = document.getElementById('settingsDeleteMessage');
  if (!currentUser || confirmText.value !== 'DELETE') { return; }

  message.textContent = '';
  message.hidden = true;
  accountDeletionInProgress = true;
  setAccountDeleteBusy(true);

  var verification;
  try {
    verification = await supabaseClient.auth.signInWithPassword({
      email: currentUser.email,
      password: password
    });
  } catch {
    accountDeletionInProgress = false;
    message.textContent = "That password isn't correct.";
    message.hidden = false;
    setAccountDeleteBusy(false);
    return;
  }
  if (verification.error) {
    accountDeletionInProgress = false;
    message.textContent = "That password isn't correct.";
    message.hidden = false;
    setAccountDeleteBusy(false);
    return;
  }

  var avatarUserId = currentUser.id;
  try {
    var avatarListing = await supabaseClient.storage.from('avatars').list(avatarUserId, { limit: 1000 });
    if (avatarListing.error) { throw new Error('avatar-list-failed'); }
    var avatarPaths = (avatarListing.data || []).map(function (file) {
      return avatarUserId + '/' + file.name;
    });
    if (avatarPaths.length) {
      var avatarRemoval = await supabaseClient.storage.from('avatars').remove(avatarPaths);
      if (avatarRemoval.error) { throw new Error('avatar-cleanup-failed'); }
    }
  } catch (error) {
    accountDeletionInProgress = false;
    message.textContent = 'Could not delete your photo. Please try again.';
    message.hidden = false;
    setAccountDeleteBusy(false);
    return;
  }

  var deletion;
  try {
    deletion = await supabaseClient.rpc('delete_my_account');
  } catch {
    accountDeletionInProgress = false;
    message.textContent = 'Could not delete your account. Please try again.';
    message.hidden = false;
    setAccountDeleteBusy(false);
    return;
  }
  if (deletion.error) {
    accountDeletionInProgress = false;
    message.textContent = 'Could not delete your account. Please try again.';
    message.hidden = false;
    setAccountDeleteBusy(false);
    return;
  }

  try {
    await supabaseClient.auth.signOut({ scope: 'local' });
  } catch {
    // The account is deleted; continue clearing local state if sign-out fails.
  }
  accountDeletionInProgress = false;
  handleAuthChange(null);
  navigateTo('home');
  showAccountDeletedNotice();
});

// Top-bar "Log in" button — opens the popup with no specific destination;
// after login, the user stays on the current page.
document.getElementById('topbarLoginBtn').addEventListener('click', function () {
  openAuthModal(null);
});

// Profile dropdown toggle (logged-in state)
document.getElementById('profileBtn').addEventListener('click', function () {
  var dropdown = document.getElementById('profileDropdown');
  var open     = !dropdown.hidden;
  dropdown.hidden = open;
  this.setAttribute('aria-expanded', String(!open));
});

// Close the dropdown on outside click
document.addEventListener('click', function (e) {
  var dropdown = document.getElementById('profileDropdown');
  var btn      = document.getElementById('profileBtn');
  if (!dropdown.hidden &&
      !dropdown.contains(e.target) &&
      e.target !== btn &&
      !btn.contains(e.target)) {
    dropdown.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
  }
});

// =============================================================
// -- Mobile hamburger menu (< 900px) --
// =============================================================

var mobileMenuBtn = document.getElementById('mobileMenuBtn');
var mobileMenu    = document.getElementById('mobileMenu');

function closeMobileMenu() {
  if (!mobileMenu || !mobileMenuBtn) { return; }
  mobileMenu.hidden = true;
  mobileMenuBtn.setAttribute('aria-expanded', 'false');
}

if (mobileMenuBtn && mobileMenu) {
  mobileMenuBtn.addEventListener('click', function () {
    var open = !mobileMenu.hidden;
    mobileMenu.hidden = open;
    mobileMenuBtn.setAttribute('aria-expanded', String(!open));
  });

  // Close when clicking any link inside the menu
  mobileMenu.querySelectorAll('.mobile-menu-link').forEach(function (link) {
    link.addEventListener('click', closeMobileMenu);
  });

  // Close on outside click
  document.addEventListener('click', function (e) {
    if (!mobileMenu.hidden &&
        !mobileMenu.contains(e.target) &&
        e.target !== mobileMenuBtn &&
        !mobileMenuBtn.contains(e.target)) {
      closeMobileMenu();
    }
  });

  // Close on Escape key
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !mobileMenu.hidden) {
      closeMobileMenu();
    }
  });
}

// Log out from either account control.
async function handleLogoutClick() {
  await supabaseClient.auth.signOut();
  // onAuthStateChange fires → handleAuthChange(null) clears everything
}

document.getElementById('logoutBtn').addEventListener('click', handleLogoutClick);
document.getElementById('settingsLogoutBtn').addEventListener('click', handleLogoutClick);

// =============================================================
// -- Auth popup --
// =============================================================

// Which page the user was trying to reach when the popup opened.
// null means they clicked "Log in" from a public page (no redirect needed).
var authDestinationPage = null;

// Current popup mode: 'login', 'signup', 'reset', or 'recovery'
var authMode = 'login';

// Cooldown timer for the reset password button (60 seconds)
var resetCooldownTimer = null;
var resetCooldownRemaining = 0;
var authSpecialView = '';
var signupPendingEmail = '';
var signupUsernameTimer = null;
var signupUsernameRequest = 0;
var signupUsernamePending = false;
var signupUsernameStatus = '';
var signupResendTimer = null;
var signupResendRemaining = 0;
var profileBootstrapSessionKey = null;

// Start or update the 60-second cooldown on the "Send reset link" button
function startResetCooldown() {
  if (resetCooldownTimer) { clearInterval(resetCooldownTimer); }
  resetCooldownRemaining = 60;
  updateResetButtonState();

  resetCooldownTimer = setInterval(function () {
    resetCooldownRemaining -= 1;
    if (resetCooldownRemaining <= 0) {
      clearInterval(resetCooldownTimer);
      resetCooldownTimer = null;
      resetCooldownRemaining = 0;
    }
    updateResetButtonState();
  }, 1000);
}

function updateResetButtonState() {
  if (authMode !== 'reset') { return; }
  var submitBtn = document.getElementById('authSubmitBtn');
  if (resetCooldownRemaining > 0) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Send reset link (' + resetCooldownRemaining + 's)';
  } else {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Send reset link';
  }
}

function clearSignupUsernameCheck() {
  if (signupUsernameTimer) { clearTimeout(signupUsernameTimer); }
  signupUsernameRequest += 1;
  signupUsernamePending = false;
  signupUsernameStatus = '';
  updateSignupUsernameFeedback();
}

function updateSignupUsernameFeedback() {
  var input = document.getElementById('authUsername');
  var value = input ? input.value.trim() : '';
  var rules = document.getElementById('authSignupUsernameRules');
  var availability = document.getElementById('authSignupUsernameAvailability');
  if (!rules || !availability) { return; }
  var valid = profileUsernameIsValid(value);
  rules.textContent = value ? (valid ? 'Username format looks good.' :
    'Use 3-20 lowercase letters, numbers, or underscores.') : '';
  rules.classList.toggle('is-valid', Boolean(value && valid));
  rules.classList.toggle('is-invalid', Boolean(value && !valid));
  availability.textContent = signupUsernameStatus === 'available' ? 'Available' :
    (signupUsernameStatus === 'taken' ? 'Already taken' :
      (signupUsernameStatus === 'error' ? 'Could not check username. Try again.' : ''));
  availability.classList.toggle('is-available', signupUsernameStatus === 'available');
  availability.classList.toggle('is-unavailable',
    signupUsernameStatus === 'taken' || signupUsernameStatus === 'error');
}

function isSignupFormValid() {
  var displayName = document.getElementById('authDisplayName').value.trim();
  var emailInput = document.getElementById('authEmail');
  var email = emailInput.value.trim();
  var password = document.getElementById('authPassword').value;
  return displayName.length >= 1 && displayName.length <= 50 &&
    profileUsernameIsValid(document.getElementById('authUsername').value.trim()) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && emailInput.validity.valid &&
    password.length >= 6 && document.getElementById('authConsent').checked &&
    signupUsernameStatus === 'available' && !signupUsernamePending;
}

function updateSignupSubmitState() {
  var displayName = document.getElementById('authDisplayName');
  if (!displayName) { return; }
  var displayFeedback = document.getElementById('authDisplayNameFeedback');
  var value = displayName.value.trim();
  displayFeedback.textContent = displayName.value && !value ? 'Enter a display name.' : '';
  displayFeedback.classList.toggle('is-unavailable', Boolean(displayFeedback.textContent));
  if (authMode === 'signup' && !authSpecialView) {
    document.getElementById('authSubmitBtn').disabled = !isSignupFormValid();
  }
}

function scheduleSignupUsernameCheck() {
  var input = document.getElementById('authUsername');
  var value = input.value.trim();
  clearSignupUsernameCheck();
  if (!profileUsernameIsValid(value)) {
    updateSignupSubmitState();
    return;
  }
  signupUsernamePending = true;
  updateSignupUsernameFeedback();
  updateSignupSubmitState();
  var request = signupUsernameRequest;
  signupUsernameTimer = setTimeout(async function () {
    try {
      var result = await supabaseClient.rpc('username_available_signup', { name: value });
      if (request !== signupUsernameRequest || authMode !== 'signup' || authSpecialView) { return; }
      signupUsernameStatus = result.error ? 'error' : (result.data ? 'available' : 'taken');
    } catch (error) {
      if (request !== signupUsernameRequest) { return; }
      signupUsernameStatus = 'error';
    }
    signupUsernamePending = false;
    updateSignupUsernameFeedback();
    updateSignupSubmitState();
  }, 400);
}

function clearSignupResendCooldown() {
  if (signupResendTimer) { clearInterval(signupResendTimer); }
  signupResendTimer = null;
  signupResendRemaining = 0;
  var button = document.getElementById('authResendSignup');
  if (button) {
    button.disabled = false;
    button.textContent = 'Resend email';
  }
}

function updateSignupResendButton() {
  var button = document.getElementById('authResendSignup');
  if (!button) { return; }
  button.disabled = signupResendRemaining > 0;
  button.textContent = signupResendRemaining > 0
    ? 'Resend email (' + signupResendRemaining + 's)' : 'Resend email';
}

function startSignupResendCooldown() {
  clearSignupResendCooldown();
  signupResendRemaining = 60;
  updateSignupResendButton();
  signupResendTimer = setInterval(function () {
    signupResendRemaining -= 1;
    if (signupResendRemaining <= 0) {
      clearSignupResendCooldown();
    } else {
      updateSignupResendButton();
    }
  }, 1000);
}

function resetAuthViewFields() {
  clearSignupUsernameCheck();
  clearSignupResendCooldown();
  authSpecialView = '';
  signupPendingEmail = '';
  document.getElementById('authDisplayName').value = '';
  document.getElementById('authUsername').value = '';
  document.getElementById('authEmail').value = '';
  document.getElementById('authPassword').value = '';
  document.getElementById('authNewPassword').value = '';
  document.getElementById('authConfirmPassword').value = '';
  document.getElementById('authConsent').checked = false;
  document.getElementById('authDisplayNameFeedback').textContent = '';
  document.getElementById('authSignupUsernameRules').textContent = '';
  document.getElementById('authSignupUsernameAvailability').textContent = '';
  document.getElementById('authSignupExisting').hidden = true;
  document.getElementById('authSignupSent').hidden = true;
  document.getElementById('authSignupSentMessage').textContent = '';
  document.getElementById('authSubmitBtn').hidden = false;
  document.getElementById('authTagline').hidden = false;
  document.getElementById('authPassword').type = 'password';
  document.getElementById('authNewPassword').type = 'password';
  document.getElementById('authConfirmPassword').type = 'password';
  ['authPwToggle', 'authNewPwToggle', 'authConfirmPwToggle'].forEach(function (id) {
    var toggle = document.getElementById(id);
    toggle.textContent = 'Show';
    toggle.setAttribute('aria-label', 'Show password');
  });
}

function showSignupResultView(view, email) {
  authMode = 'signup';
  authSpecialView = view;
  signupPendingEmail = email;
  clearSignupUsernameCheck();
  document.getElementById('authDisplayName').value = '';
  document.getElementById('authUsername').value = '';
  document.getElementById('authEmail').value = email;
  document.getElementById('authPassword').value = '';
  document.getElementById('authConsent').checked = false;
  document.getElementById('authDisplayNameGroup').hidden = true;
  document.getElementById('authUsernameGroup').hidden = true;
  document.getElementById('authEmailGroup').hidden = true;
  document.getElementById('authPasswordGroup').hidden = true;
  document.getElementById('authConsentGroup').hidden = true;
  document.getElementById('authNewPasswordGroup').hidden = true;
  document.getElementById('authConfirmPasswordGroup').hidden = true;
  document.getElementById('authBackToLogin').hidden = true;
  document.getElementById('authToggle').hidden = true;
  document.getElementById('authSubmitBtn').hidden = true;
  document.getElementById('authTagline').hidden = true;
  document.getElementById('authSignupExisting').hidden = view !== 'existing';
  document.getElementById('authSignupSent').hidden = view !== 'sent';
  if (view === 'sent') {
    document.getElementById('authSignupSentMessage').textContent =
      'We sent a confirmation link to ' + email + '. Open it to finish creating your account.';
  }
  hideAuthMsg();
  document.getElementById(view === 'existing' ? 'authExistingLogin' : 'authResendSignup').focus();
}

// Open the auth popup. destinationPage is the protected page they asked
// for, or null if they just clicked "Log in" from a public page.
function openAuthModal(destinationPage) {
  authDestinationPage = destinationPage;

  // Reset to login mode and clear fields / messages each time.
  setAuthMode('login');
  hideAuthMsg();

  // Show the popup, lock main content scrolling, focus the email field
  document.getElementById('authModal').removeAttribute('hidden');
  document.getElementById('mainContent').style.overflowY = 'hidden';
  document.getElementById('authEmail').focus();
}

// Close the popup and restore main content scrolling.
// If the user cancelled (no login), navigate back to the last public page.
function closeAuthModal(cancelled) {
  // Do not allow closing the popup while setting a new password via recovery link
  if (cancelled && authMode === 'recovery') {
    return;
  }

  document.getElementById('authModal').setAttribute('hidden', '');
  document.getElementById('mainContent').style.overflowY = '';

  if (cancelled) {
    // Send them back to wherever they were before trying a protected page
    navigateTo(lastPublicPage);
  }
}

// Switch the popup between 'login', 'signup', 'reset', and 'recovery' views.
function setAuthMode(mode) {
  authMode = mode;
  resetAuthViewFields();

  var titleEl        = document.getElementById('authModalTitle');
  var taglineEl      = document.getElementById('authTagline');
  var closeBtn       = document.getElementById('authModalClose');
  var toggleGroup    = document.getElementById('authToggle');
  var loginToggle    = document.getElementById('authModeLogin');
  var signupToggle   = document.getElementById('authModeSignup');
  var emailGroup     = document.getElementById('authEmailGroup');
  var passwordGroup  = document.getElementById('authPasswordGroup');
  var displayNameGroup = document.getElementById('authDisplayNameGroup');
  var usernameGroup = document.getElementById('authUsernameGroup');
  var forgotLink     = document.getElementById('authForgotLink');
  var newPwGroup     = document.getElementById('authNewPasswordGroup');
  var confirmPwGroup = document.getElementById('authConfirmPasswordGroup');
  var backLink       = document.getElementById('authBackToLogin');
  var submitBtn      = document.getElementById('authSubmitBtn');
  var consentGroup   = document.getElementById('authConsentGroup');
  var consentCheckbox = document.getElementById('authConsent');

  var isLogin    = (mode === 'login');
  var isSignup   = (mode === 'signup');
  var isReset    = (mode === 'reset');
  var isRecovery = (mode === 'recovery');

  consentCheckbox.checked = false;
  consentGroup.hidden = !isSignup;
  displayNameGroup.hidden = !isSignup;
  usernameGroup.hidden = !isSignup;
  document.getElementById('authSignupExisting').hidden = true;
  document.getElementById('authSignupSent').hidden = true;
  submitBtn.hidden = false;
  taglineEl.hidden = false;

  // Toggle visibility of view-specific controls
  closeBtn.hidden       = isRecovery;
  toggleGroup.hidden    = (isReset || isRecovery);
  emailGroup.hidden     = isRecovery;
  passwordGroup.hidden  = (isReset || isRecovery);
  forgotLink.hidden     = !isLogin;
  newPwGroup.hidden     = !isRecovery;
  confirmPwGroup.hidden = !isRecovery;
  backLink.hidden       = !isReset;

  loginToggle.classList.toggle('active', isLogin);
  signupToggle.classList.toggle('active', isSignup);

  if (isLogin) {
    titleEl.textContent   = 'Workout Tracker';
    taglineEl.textContent = 'Log in to track your workouts';
    submitBtn.disabled    = false;
    submitBtn.textContent = 'Log in';
    document.getElementById('authPassword').autocomplete = 'current-password';
  } else if (isSignup) {
    titleEl.textContent   = 'Workout Tracker';
    taglineEl.textContent = 'Create an account to track your workouts';
    submitBtn.disabled    = true;
    submitBtn.textContent = 'Sign up';
    document.getElementById('authPassword').autocomplete = 'new-password';
  } else if (isReset) {
    titleEl.textContent   = 'Reset password';
    taglineEl.textContent = 'Enter your email to receive a reset link';
    updateResetButtonState();
  } else if (isRecovery) {
    titleEl.textContent   = 'Set new password';
    taglineEl.textContent = 'Choose a strong password for your account';
    submitBtn.disabled    = false;
    submitBtn.textContent = 'Save password';
  }

  hideAuthMsg();
  updateSignupUsernameFeedback();
  updateSignupSubmitState();
}

// Mode toggle buttons
document.getElementById('authModeLogin').addEventListener('click', function () {
  setAuthMode('login');
});
document.getElementById('authModeSignup').addEventListener('click', function () {
  setAuthMode('signup');
});
document.getElementById('authConsent').addEventListener('change', function () {
  updateSignupSubmitState();
});

document.getElementById('authDisplayName').addEventListener('input', updateSignupSubmitState);
document.getElementById('authUsername').addEventListener('input', function () {
  this.value = this.value.toLowerCase();
  scheduleSignupUsernameCheck();
});
document.getElementById('authEmail').addEventListener('input', updateSignupSubmitState);
document.getElementById('authPassword').addEventListener('input', updateSignupSubmitState);

// Forgot password & Back to log in links
document.getElementById('authForgotLink').addEventListener('click', function () {
  setAuthMode('reset');
  document.getElementById('authEmail').focus();
});
document.getElementById('authBackToLogin').addEventListener('click', function () {
  setAuthMode('login');
  document.getElementById('authEmail').focus();
});
document.getElementById('authExistingLogin').addEventListener('click', function () {
  var email = signupPendingEmail;
  setAuthMode('login');
  document.getElementById('authEmail').value = email;
  document.getElementById('authEmail').focus();
});
document.getElementById('authExistingForgot').addEventListener('click', function () {
  var email = signupPendingEmail;
  setAuthMode('reset');
  document.getElementById('authEmail').value = email;
  document.getElementById('authEmail').focus();
});
document.getElementById('authDifferentSignupEmail').addEventListener('click', function () {
  setAuthMode('signup');
  document.getElementById('authEmail').focus();
});
document.getElementById('authResendSignup').addEventListener('click', async function () {
  if (!signupPendingEmail || signupResendRemaining > 0) { return; }
  var button = this;
  button.disabled = true;
  button.textContent = 'Please wait...';
  hideAuthMsg();
  try {
    var result = await supabaseClient.auth.resend({
      type: 'signup',
      email: signupPendingEmail,
      options: { emailRedirectTo: window.location.origin + window.location.pathname }
    });
    if (result.error) {
      button.disabled = false;
      button.textContent = 'Resend email';
      showAuthMsg('Could not resend your confirmation email. Please try again.', true);
      return;
    }
    startSignupResendCooldown();
  } catch (error) {
    button.disabled = false;
    button.textContent = 'Resend email';
    showAuthMsg('Could not resend your confirmation email. Please try again.', true);
  }
});

// Reusable Show/Hide password toggle wiring
function wirePasswordToggle(toggleId, inputId) {
  document.getElementById(toggleId).addEventListener('click', function () {
    var input = document.getElementById(inputId);
    var showing = input.type === 'text';
    input.type       = showing ? 'password' : 'text';
    this.textContent = showing ? 'Show' : 'Hide';
    this.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
  });
}

wirePasswordToggle('authPwToggle', 'authPassword');
wirePasswordToggle('authNewPwToggle', 'authNewPassword');
wirePasswordToggle('authConfirmPwToggle', 'authConfirmPassword');
wirePasswordToggle('settingsNewPasswordToggle', 'settingsNewPassword');
wirePasswordToggle('settingsConfirmPasswordToggle', 'settingsConfirmPassword');
wirePasswordToggle('settingsDeletePasswordToggle', 'settingsDeletePassword');

// X button closes the popup (cancelled = true → return to last public page)
document.getElementById('authModalClose').addEventListener('click', function () {
  closeAuthModal(true);
});

// Click on the dark backdrop (but not inside the white box) also closes it
document.getElementById('authModal').addEventListener('click', function (e) {
  if (e.target === this) { closeAuthModal(true); }
});

// Esc key closes the popup
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') {
    var modal = document.getElementById('authModal');
    if (!modal.hidden) { closeAuthModal(true); }
  }
});

// Show a message inside the popup (error or info)
function showAuthMsg(msg, isError) {
  var el = document.getElementById('authMsg');
  el.textContent   = msg;
  el.style.display = 'block';
  el.style.color   = isError ? '#c53030' : '#2b6cb0';
}

function hideAuthMsg() {
  var el = document.getElementById('authMsg');
  el.textContent   = '';
  el.style.display = 'none';
}

// Map raw Supabase error strings to something user-friendly
function friendlyAuthError(message) {
  if (!message) { return 'Something went wrong. Please try again.'; }
  var m = message.toLowerCase();
  if (m.includes('invalid login credentials') || m.includes('invalid credentials')) {
    return 'Incorrect email or password.';
  }
  if (m.includes('email not confirmed')) {
    return 'Please confirm your email address before logging in.';
  }
  if (m.includes('user already registered') || m.includes('already been registered')) {
    return 'An account with that email already exists.';
  }
  if (m.includes('password should be at least') || m.includes('weak password')) {
    return 'Password must be at least 6 characters.';
  }
  if (m.includes('unable to validate email address')) {
    return 'Please enter a valid email address.';
  }
  return 'Something went wrong. Please try again.';
}

function signupSignupErrorMessage(error) {
  var message = error && typeof error.message === 'string' ? error.message.toLowerCase() : '';
  if (message.indexOf('weak password') !== -1 ||
      (message.indexOf('password') !== -1 &&
       (message.indexOf('at least') !== -1 || message.indexOf('too short') !== -1))) {
    return 'Password must be at least 6 characters.';
  }
  return 'Could not create your account. Please try again.';
}

// Main submit handler — runs login, signup, reset request, or password update
document.getElementById('authSubmitBtn').addEventListener('click', async function () {
  hideAuthMsg();

  // -- Reset password request --
  if (authMode === 'reset') {
    if (resetCooldownRemaining > 0) { return; }

    var resetEmail = document.getElementById('authEmail').value.trim();
    var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(resetEmail)) {
      showAuthMsg('Please enter a valid email address.', true);
      return;
    }

    this.disabled    = true;
    this.textContent = 'Please wait…';

    var resetResult = await supabaseClient.auth.resetPasswordForEmail(resetEmail, {
      redirectTo: window.location.origin + window.location.pathname
    });

    if (resetResult.error) {
      this.disabled    = false;
      this.textContent = 'Send reset link';
      showAuthMsg('Something went wrong. Please try again.', true);
      return;
    }

    showAuthMsg('If an account exists for that email, we sent a reset link. Check your inbox and spam folder.', false);
    startResetCooldown();
    return;
  }

  // -- Set new password (PASSWORD_RECOVERY flow) --
  if (authMode === 'recovery') {
    var newPassword     = document.getElementById('authNewPassword').value;
    var confirmPassword = document.getElementById('authConfirmPassword').value;

    if (newPassword.length < 10) {
      showAuthMsg('Password must be at least 10 characters.', true);
      return;
    }
    if (!/[a-z]/.test(newPassword)) {
      showAuthMsg('Password must include a lowercase letter.', true);
      return;
    }
    if (!/[A-Z]/.test(newPassword)) {
      showAuthMsg('Password must include an uppercase letter.', true);
      return;
    }
    if (!/[0-9]/.test(newPassword)) {
      showAuthMsg('Password must include a digit.', true);
      return;
    }
    if (newPassword !== confirmPassword) {
      showAuthMsg('Passwords do not match.', true);
      return;
    }

    this.disabled    = true;
    this.textContent = 'Please wait…';

    var updateResult = await supabaseClient.auth.updateUser({ password: newPassword });

    this.disabled    = false;
    this.textContent = 'Save password';

    if (updateResult.error) {
      showAuthMsg('Could not update your password. The link may have expired. Please request a new one.', true);
      return;
    }

    isRecoveryMode = false;
    history.replaceState(null, '', window.location.pathname + window.location.search + '#log');
    authDestinationPage = 'log';
    closeAuthModal(false);
    navigateTo('log');
    loadAndRender();
    showConfirmNotice('Password updated. You are logged in.', false);
    return;
  }

  // -- Log in / Sign up --
  var isSignup = authMode === 'signup';
  var email    = document.getElementById('authEmail').value.trim();
  var password = document.getElementById('authPassword').value;
  var submitButton = this;

  if (isSignup && !isSignupFormValid()) {
    updateSignupSubmitState();
    return;
  }

  if (!isSignup && (!email || !password)) {
    showAuthMsg('Please enter your email and password.', true);
    return;
  }

  submitButton.disabled = true;
  submitButton.textContent = isSignup ? 'Please wait...' : 'Please wait…';

  if (isSignup) {
    var displayName = document.getElementById('authDisplayName').value.trim();
    var username = document.getElementById('authUsername').value.trim().toLowerCase();
    var signupResult;
    try {
      signupResult = await supabaseClient.auth.signUp({
        email: email,
        password: password,
        options: {
          emailRedirectTo: window.location.origin + window.location.pathname,
          data: { display_name: displayName, username: username }
        }
      });
    } catch (error) {
      submitButton.textContent = 'Sign up';
      updateSignupSubmitState();
      showAuthMsg(signupSignupErrorMessage(error), true);
      return;
    }

    submitButton.textContent = 'Sign up';
    if (signupResult.error) {
      updateSignupSubmitState();
      showAuthMsg(signupSignupErrorMessage(signupResult.error), true);
      return;
    }
    var signupUser = signupResult.data && signupResult.data.user;
    if (signupUser && Array.isArray(signupUser.identities) && signupUser.identities.length === 0) {
      showSignupResultView('existing', email);
      return;
    }
    showSignupResultView('sent', email);
    return;
  }

  var result = await supabaseClient.auth.signInWithPassword({ email: email, password: password });
  submitButton.disabled = false;
  submitButton.textContent = 'Log in';
  if (result.error) {
    showAuthMsg(friendlyAuthError(result.error.message), true);
    return;
  }
  // Success — onAuthStateChange fires and takes over.
});

function updateLoadedProfile(userId) {
  if (currentUser && currentUser.id === userId && profileLoadedForUser === userId &&
      !document.getElementById('page-profile').hidden && currentProfile) {
    populateProfileForm(currentProfile);
    document.getElementById('profileLoading').hidden = true;
    document.getElementById('profileContent').hidden = false;
    document.getElementById('profileWelcomeBanner').hidden = true;
  }
}

function isProfileBootstrapValidationError(error) {
  return error && ['23514', '23502', '22001', '22003'].indexOf(error.code) !== -1;
}

async function initializeSignedInProfile(user, session) {
  var sessionKey = user.id + ':' + (session && session.expires_at ? session.expires_at : 'active');
  if (profileBootstrapSessionKey === sessionKey) { return; }
  profileBootstrapSessionKey = sessionKey;

  try {
    var profileResult = await supabaseClient.from('profiles')
      .select('user_id, display_name, username, date_of_birth, height_cm, gender, goal, experience, avatar_path')
      .eq('user_id', user.id).maybeSingle();
    if (!currentUser || currentUser.id !== user.id) { return; }
    if (profileResult.error) {
      showConfirmNotice('Could not load your profile. Please visit My profile to try again.', true);
      return;
    }
    if (profileResult.data) {
      currentProfile = profileResult.data;
      updateLoadedProfile(user.id);
      return;
    }

    var metadata = user.user_metadata || {};
    var displayName = typeof metadata.display_name === 'string' ? metadata.display_name.trim() : '';
    var username = typeof metadata.username === 'string' ? metadata.username : '';
    if (displayName.length < 1 || displayName.length > 50 || !profileUsernameIsValid(username)) {
      return;
    }

    var createResult = await supabaseClient.from('profiles').upsert({
      user_id: user.id,
      display_name: displayName,
      username: username
    }, { onConflict: 'user_id' });
    if (!currentUser || currentUser.id !== user.id) { return; }
    if (createResult.error) {
      if (createResult.error.code === '23505' || isProfileBootstrapValidationError(createResult.error)) {
        currentProfile = null;
        profileLoadedForUser = null;
        profileSignupUsernameErrorUserId = user.id;
        navigateTo('profile');
      } else {
        showConfirmNotice('Could not set up your profile. Please visit My profile to try again.', true);
      }
      return;
    }
    currentProfile = {
      user_id: user.id,
      display_name: displayName,
      username: username,
      date_of_birth: null,
      height_cm: null,
      gender: null,
      goal: null,
      experience: null,
      avatar_path: null
    };
    updateLoadedProfile(user.id);
  } catch (error) {
    if (currentUser && currentUser.id === user.id) {
      showConfirmNotice('Could not set up your profile. Please visit My profile to try again.', true);
    }
  }
}

// =============================================================
// -- Auth state handling --
// =============================================================

// Called whenever the session changes (login, logout, page reload).
// This is the single place that reacts to auth state.
function handleAuthChange(user, authEvent) {
  var previousUserId = currentUser && currentUser.id;
  if (!user) {
    profileBootstrapSessionKey = null;
    clearAvatarResources();
  } else if (previousUserId && previousUserId !== user.id) {
    clearAvatarResources();
  }
  if (!user || !currentUser || currentUser.id !== user.id) {
    resetProfileState();
  }
  currentUser = user;
  if (!user || !currentProfile || currentProfile.user_id !== user.id) {
    renderAvatarInitials(document.getElementById('profileAvatar'), {
      display_name: '', username: '', user_id: user ? user.id : null
    }, 72);
    updateProfilePhotoControls();
  }
  updateTopBar(user);

  if (user) {
    entriesLoaded = false;
    entriesLoadFailed = false;
    renderSettings(user);

    // User just logged in (or already had a session on page load)
    closeAuthModal(false); // close without redirecting to lastPublicPage

    // Navigate to the page they were trying to reach, or the default
    var dest = authDestinationPage || (location.hash.replace('#', '') || 'home');
    authDestinationPage = null; // clear so it isn't reused
    navigateTo(dest);

    // Load their workout data
    loadAndRender();
    renderHome();
  } else {
    // User logged out or has no session
    // Clear in-memory cache, form state, and displayed email
    accountDeletionInProgress = false;
    cachedEntries = [];
    entriesLoaded = false;
    entriesLoadFailed = false;
    renderSettings(null);
    renderHome();
    document.getElementById('userEmail').textContent = '';
    cancelEdit();

    // Clear workout data from all list containers
    historySearchQuery    = '';
    historyCategoryFilter = 'All';
    historyVisibleDays    = 10;
    progressExerciseKey   = '';
    progressExerciseFilter = '';
    document.getElementById('entryList').innerHTML      = '';
    document.getElementById('entryListToday').innerHTML = '';
    document.getElementById('todayInLog').innerHTML     = '';
    var progContent = document.getElementById('progressContent');
    var progState   = document.getElementById('progressState');
    if (progContent) { progContent.hidden = true; }
    if (progState)   { progState.innerHTML = ''; }

    // Navigate to exercises (public) if currently on a protected page
    var current = location.hash.replace('#', '');
    if (PROTECTED_PAGES.indexOf(current) !== -1) {
      if (current === 'profile' && authEvent === 'INITIAL_SESSION') {
        openAuthModal('profile');
      } else {
        navigateTo('exercises');
      }
    }
  }
}

// Supabase listener — fires on every auth event and once on page load
supabaseClient.auth.onAuthStateChange(function (event, session) {
  var hash = location.hash.replace('#', '');

  if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session && !accountDeletionInProgress) {
    initializeSignedInProfile(session.user, session);
  }

  if (event === 'PASSWORD_RECOVERY') {
    isRecoveryMode = true;
    pendingEmailConfirm = false;
    currentUser = session ? session.user : null;
    updateTopBar(currentUser);

    setAuthMode('recovery');
    document.getElementById('authNewPassword').value     = '';
    document.getElementById('authConfirmPassword').value = '';
    document.getElementById('authModal').removeAttribute('hidden');
    document.getElementById('mainContent').style.overflowY = 'hidden';
    document.getElementById('authNewPassword').focus();
    return;
  }

  if (isRecoveryMode) {
    // Keep the recovery popup open until the user finishes saving the new password
    return;
  }

  // Password re-checking during account deletion can emit SIGNED_IN.
  if (accountDeletionInProgress && event === 'SIGNED_IN') { return; }

  if (event === 'SIGNED_IN' && session &&
      (pendingEmailConfirm || (hash.indexOf('access_token=') === 0 && hash.indexOf('type=recovery') === -1))) {
    pendingEmailConfirm = false;
    history.replaceState(null, '', window.location.pathname + window.location.search + '#log');
    authDestinationPage = 'log';
    handleAuthChange(session.user);
    showConfirmNotice('Email confirmed. You are logged in.', false);
    return;
  }

  handleAuthChange(session ? session.user : null, event);
});

// =============================================================
// -- Init --
// =============================================================

(async function () {
  // Display today's formatted date under the Log workout and Today titles
  var formattedToday = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });
  var logDateEl = document.getElementById('logTodayDate');
  if (logDateEl) { logDateEl.textContent = formattedToday; }
  var todayDateEl = document.getElementById('todayPageDate');
  if (todayDateEl) { todayDateEl.textContent = formattedToday; }

  // Apply saved unit preference before anything renders
  document.getElementById('category').value = '';
  document.getElementById('unit').value = loadUnit();
  setExerciseType('strength', false);
  syncUnitToggle();
  syncCategoryChips();
  var initialSets = parseInt(document.getElementById('numSets').value, 10);
  if (!Number.isInteger(initialSets) || initialSets < 1 || initialSets > 30) {
    initialSets = 1;
    document.getElementById('numSets').value = 1;
  }
  renderSetRows(initialSets, []);

  // Check for an existing session
  var result = await supabaseClient.auth.getSession();
  var user   = result.data.session ? result.data.session.user : null;

  currentUser = user;
  updateTopBar(user);
  renderSettings(user);

  // Decide the starting page
  var hash = location.hash.replace('#', '');

  if (hash.indexOf('error=') === 0) {
    // Expired or already-used email confirmation link
    history.replaceState(null, '', window.location.pathname + window.location.search + '#exercises');
    navigateTo('exercises');
    showConfirmNotice('That link has expired or was already used. Please log in or sign up again.', true);
  } else if (hash.indexOf('access_token=') === 0) {
    // Leave hash intact until supabase-js finishes restoring the session
  } else if (!hash) {
    // No hash: open Home for both signed-in and signed-out visits.
    navigateTo('home');
  } else {
    // Hash present — navigateTo handles the protected-page check
    navigateTo(hash);
  }

  // If logged in, load data
  if (user) { loadAndRender(); }
})();

// =============================================================
// -- Workout app --
// =============================================================

// -- Unit preference (stays in localStorage) --

function saveUnit(unit) {
  localStorage.setItem(UNIT_KEY, unit);
}

function loadUnit() {
  return localStorage.getItem(UNIT_KEY) || 'kg';
}

// -- Supabase storage layer --

// Fetch all entries for the logged-in user, ordered newest first.
// Returns an array of entry objects, or null if the request failed.
async function fetchEntries() {
  var result = await supabaseClient
    .from('workout_entries')
    .select('id, entry_date, category, exercise, unit, sets')
    .order('entry_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (result.error) {
    showError('Could not load your workouts. Please try again.');
    return null;
  }

  // Map entry_date -> date so the rest of the app doesn't need to change
  return result.data.map(function (row) {
    return {
      id:       row.id,
      date:     row.entry_date,
      category: row.category,
      exercise: row.exercise,
      unit:     row.unit,
      sets:     row.sets
    };
  });
}

// Insert a new entry. Returns the saved row or null on failure.
async function insertEntry(entry) {
  var result = await supabaseClient
    .from('workout_entries')
    .insert({
      entry_date: entry.date,
      category:   entry.category,
      exercise:   entry.exercise,
      unit:       entry.unit,
      sets:       entry.sets
    })
    .select('id, entry_date, category, exercise, unit, sets')
    .single();

  if (result.error) {
    showError('Could not save your workout. Please try again.');
    return null;
  }

  var row = result.data;
  return {
    id:       row.id,
    date:     row.entry_date,
    category: row.category,
    exercise: row.exercise,
    unit:     row.unit,
    sets:     row.sets
  };
}

// Update an existing entry by id. Returns true on success, false on failure.
async function updateEntry(id, fields) {
  var result = await supabaseClient
    .from('workout_entries')
    .update({
      category: fields.category,
      exercise: fields.exercise,
      unit:     fields.unit,
      sets:     fields.sets
    })
    .eq('id', id);

  if (result.error) {
    showError('Could not update your workout. Please try again.');
    return false;
  }
  return true;
}

// Delete an entry by id. Returns true on success, false on failure.
async function deleteEntryById(id) {
  var result = await supabaseClient
    .from('workout_entries')
    .delete()
    .eq('id', id);

  if (result.error) {
    showError('Could not delete your workout. Please try again.');
    return false;
  }
  return true;
}

// -- Helpers --

// Returns today as YYYY-MM-DD in local time
function todayISO() {
  const d  = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + mm + '-' + dd;
}

// -- Exercise type helpers & formatting --

function getDistanceUnit(unit) {
  return (unit === 'lbs') ? 'mi' : 'km';
}

function formatDuration(totalSeconds) {
  var total = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  var mins  = Math.floor(total / 60);
  var secs  = total % 60;
  return mins + ':' + String(secs).padStart(2, '0');
}

function formatSetText(set, unit) {
  var kind = (set && set.kind) ? set.kind : 'strength';
  if (kind === 'bodyweight') {
    return set.reps + ' reps';
  }
  if (kind === 'timed') {
    return formatDuration(set.seconds);
  }
  if (kind === 'cardio') {
    var timeStr = formatDuration(set.seconds);
    if (set.distance !== undefined && set.distance !== null && set.distance !== '') {
      return timeStr + ' - ' + set.distance + ' ' + getDistanceUnit(unit);
    }
    return timeStr;
  }
  return set.reps + ' x ' + set.weight + ' ' + unit;
}

// Show the most recent matching workout and allow its set values to be copied.
function normalizeLastTimeExerciseName(name) {
  return String(name || '').toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatLastTimeDate(dateString) {
  var parts = String(dateString || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some(function (part) { return !Number.isFinite(part); })) {
    return String(dateString || '');
  }

  var entryDay = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  var todayParts = todayISO().split('-').map(Number);
  var todayDay = Date.UTC(todayParts[0], todayParts[1] - 1, todayParts[2]);
  var daysAgo = Math.floor((todayDay - entryDay) / 86400000);
  if (daysAgo <= 0) { return 'Today'; }
  if (daysAgo === 1) { return 'Yesterday'; }
  if (daysAgo <= 7) { return daysAgo + ' days ago'; }

  var date = new Date(entryDay);
  var weekday = date.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });
  var day = date.toLocaleDateString('en-GB', { day: 'numeric', timeZone: 'UTC' });
  var month = date.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
  return weekday + ' ' + day + ' ' + month;
}

function renderLastTimeCard() {
  var card = document.getElementById('lastTimeCard');
  var label = document.getElementById('lastTimeLabel');
  var pills = document.getElementById('lastTimePills');
  var setsWrap = document.getElementById('lastTimeSets');
  var key = normalizeLastTimeExerciseName(document.getElementById('exerciseName').value);
  var match = (editingId === null && key)
    ? cachedEntries.find(function (entry) {
      return normalizeLastTimeExerciseName(entry.exercise) === key;
    })
    : null;

  if (!match || !Array.isArray(match.sets) || match.sets.length === 0) {
    lastTimeEntry = null;
    card.hidden = true;
    label.textContent = '';
    pills.textContent = '';
    setsWrap.textContent = '';
    var notice = document.getElementById('lastTimeCopyNotice');
    notice.hidden = true;
    notice.textContent = '';
    if (lastTimeCopyNoticeTimer) { clearTimeout(lastTimeCopyNoticeTimer); }
    return;
  }

  var notice = document.getElementById('lastTimeCopyNotice');
  notice.hidden = true;
  notice.textContent = '';
  if (lastTimeCopyNoticeTimer) { clearTimeout(lastTimeCopyNoticeTimer); }

  lastTimeEntry = match;
  label.textContent = 'Last time: ' + formatLastTimeDate(match.date);
  pills.textContent = '';

  var typePill = document.createElement('span');
  typePill.className = 'today-type-pill';
  typePill.textContent = getEntryTypeLabel(match);
  pills.appendChild(typePill);

  var categoryPill = document.createElement('span');
  categoryPill.className = 'log-cat-pill log-cat-' + String(match.category || 'other').toLowerCase();
  categoryPill.textContent = match.category || 'Other';
  pills.appendChild(categoryPill);

  setsWrap.textContent = '';
  match.sets.slice(0, 8).forEach(function (set) {
    var chip = document.createElement('span');
    chip.className = 'log-set-chip';
    chip.textContent = formatSetText(set, match.unit);
    setsWrap.appendChild(chip);
  });
  if (match.sets.length > 8) {
    var moreChip = document.createElement('span');
    moreChip.className = 'log-set-chip log-last-time-more';
    moreChip.textContent = '+' + (match.sets.length - 8) + ' more';
    setsWrap.appendChild(moreChip);
  }

  card.hidden = false;
}

function scheduleLastTimeUpdate() {
  if (lastTimeDebounceTimer) { clearTimeout(lastTimeDebounceTimer); }
  lastTimeDebounceTimer = setTimeout(renderLastTimeCard, 150);
}

function copyLastTimeEntrySets() {
  if (lastTimeDebounceTimer) { clearTimeout(lastTimeDebounceTimer); }
  renderLastTimeCard();
  if (!lastTimeEntry || editingId !== null) { return; }
  var sets = lastTimeEntry.sets;
  var type = sets[0].kind || 'strength';
  if (['strength', 'bodyweight', 'timed', 'cardio'].indexOf(type) === -1) {
    type = 'strength';
  }

  document.getElementById('unit').value = lastTimeEntry.unit || loadUnit();
  syncUnitToggle();
  document.getElementById('numSets').value = String(sets.length);
  setExerciseType(type, false);
  renderSetRows(sets.length, sets);

  if (!categoryManuallyChosen) {
    document.getElementById('category').value = lastTimeEntry.category;
    syncCategoryChips();
    clearCategoryInvalid();
  }

  var firstInput = document.querySelector('#setsContainer input');
  if (firstInput) { firstInput.focus(); }

  var notice = document.getElementById('lastTimeCopyNotice');
  notice.textContent = 'Sets copied';
  notice.hidden = false;
  if (lastTimeCopyNoticeTimer) { clearTimeout(lastTimeCopyNoticeTimer); }
  lastTimeCopyNoticeTimer = setTimeout(function () {
    notice.hidden = true;
    notice.textContent = '';
  }, 2000);
}

function detectDefaultType(category, exerciseName) {
  if (category === 'Cardio') { return 'cardio'; }

  var name = (exerciseName || '').toLowerCase();
  var timedKeywords = ['plank', 'wall sit', 'hold', 'hang', 'static'];
  for (var i = 0; i < timedKeywords.length; i++) {
    if (name.indexOf(timedKeywords[i]) !== -1) { return 'timed'; }
  }

  var bodyweightKeywords = [
    'push-up', 'pushup', 'pull-up', 'pullup', 'chin-up',
    'dip', 'sit-up', 'situp', 'crunch', 'burpee', 'mountain climber'
  ];
  for (var j = 0; j < bodyweightKeywords.length; j++) {
    if (name.indexOf(bodyweightKeywords[j]) !== -1) { return 'bodyweight'; }
  }

  return 'strength';
}

function applySmartDefaultType() {
  if (typeManuallyChosen || editingId !== null) { return; }
  var category = document.getElementById('category').value;
  var exercise = document.getElementById('exerciseName').value;
  var detected = detectDefaultType(category, exercise);
  if (detected !== currentSetType) {
    setExerciseType(detected, false);
  }
}

function updateSetsHeader() {
  var header = document.getElementById('logSetsHeader');
  if (!header) { return; }
  header.className = 'log-sets-header type-' + currentSetType;
  header.innerHTML = '';

  var cols;
  if (currentSetType === 'bodyweight') {
    cols = ['Set', 'Reps'];
  } else if (currentSetType === 'timed') {
    cols = ['Set', 'Min', 'Sec'];
  } else if (currentSetType === 'cardio') {
    cols = ['Set', 'Min', 'Sec', 'Distance (opt)'];
  } else {
    cols = ['Set', 'Reps', 'Weight'];
  }

  cols.forEach(function (label) {
    var span = document.createElement('span');
    span.textContent = label;
    header.appendChild(span);
  });
}

function setExerciseType(type, isManual) {
  currentSetType = type;
  if (isManual) { typeManuallyChosen = true; }

  // Update segmented control active state
  document.querySelectorAll('#logTypeToggle .log-seg-btn').forEach(function (btn) {
    var active = btn.dataset.type === type;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  // Hide kg/lbs unit toggle for Bodyweight and Timed
  var unitGroup   = document.getElementById('logUnitGroup');
  var controlsRow = document.getElementById('logControlsRow');
  var unitLabel   = document.getElementById('logUnitLabel');
  var hideUnit    = (type === 'bodyweight' || type === 'timed');

  if (unitGroup) { unitGroup.hidden = hideUnit; }
  if (controlsRow) { controlsRow.classList.toggle('unit-hidden', hideUnit); }
  if (unitLabel) { unitLabel.textContent = (type === 'cardio') ? 'Distance unit' : 'Unit'; }

  // Update toggle button labels (kg/lbs vs km/mi) without changing stored value
  document.querySelectorAll('#logUnitToggle .log-seg-btn').forEach(function (btn) {
    if (type === 'cardio') {
      btn.textContent = (btn.dataset.value === 'lbs') ? 'mi' : 'km';
    } else {
      btn.textContent = btn.dataset.value;
    }
  });

  updateSetsHeader();

  // Regenerate set rows keeping the same count
  var count = parseInt(document.getElementById('numSets').value, 10);
  if (!Number.isInteger(count) || count < 1 || count > 30) { count = 1; }
  renderSetRows(count, []);
}

// Snapshots current values from rendered set rows based on the active type
function collectSetValues() {
  const rows = document.querySelectorAll('.set-row');
  return Array.from(rows).map(function (row) {
    var repsEl     = row.querySelector('.input-reps');
    var weightEl   = row.querySelector('.input-weight');
    var minsEl     = row.querySelector('.input-minutes');
    var secsEl     = row.querySelector('.input-seconds');
    var distanceEl = row.querySelector('.input-distance');
    return {
      reps:     repsEl ? repsEl.value : '',
      weight:   weightEl ? weightEl.value : '',
      minutes:  minsEl ? minsEl.value : '',
      secs:     secsEl ? secsEl.value : '',
      distance: distanceEl ? distanceEl.value : ''
    };
  });
}

// -- Set rows --

// Rebuilds the per-set input rows for the current exercise type.
// preserved = array of previous row values OR saved set objects (keeps typed/saved values).
function renderSetRows(count, preserved) {
  preserved = preserved || [];
  const container = document.getElementById('setsContainer');
  var currentUnit = document.getElementById('unit').value || 'kg';
  var distUnit    = getDistanceUnit(currentUnit);
  container.innerHTML = '';

  for (var i = 0; i < count; i++) {
    var item = preserved[i] || {};
    var row  = document.createElement('div');
    row.className = 'set-row type-' + currentSetType;

    var lbl       = document.createElement('span');
    lbl.className   = 'set-label set-badge';
    lbl.textContent = String(i + 1);
    row.appendChild(lbl);

    if (currentSetType === 'strength' || currentSetType === 'bodyweight') {
      var repsInput       = document.createElement('input');
      repsInput.type        = 'number';
      repsInput.className   = 'input-reps';
      repsInput.placeholder = 'Reps';
      repsInput.min         = '1';
      repsInput.max         = '999';
      repsInput.setAttribute('inputmode', 'numeric');
      repsInput.setAttribute('aria-label', 'Set ' + (i + 1) + ' reps');
      repsInput.value       = (item.reps !== undefined && item.reps !== null) ? item.reps : '';
      row.appendChild(repsInput);
    }

    if (currentSetType === 'strength') {
      var weightWrap = document.createElement('div');
      weightWrap.className = 'log-weight-wrap';

      var weightInput       = document.createElement('input');
      weightInput.type        = 'number';
      weightInput.className   = 'input-weight';
      weightInput.placeholder = '0';
      weightInput.min         = '0';
      weightInput.max         = '2000';
      weightInput.step        = '0.5';
      weightInput.setAttribute('inputmode', 'decimal');
      weightInput.setAttribute('aria-label', 'Set ' + (i + 1) + ' weight');
      weightInput.value       = (item.weight !== undefined && item.weight !== null) ? item.weight : '';

      var unitSuffix = document.createElement('span');
      unitSuffix.className   = 'log-weight-unit';
      unitSuffix.textContent = currentUnit;

      weightWrap.appendChild(weightInput);
      weightWrap.appendChild(unitSuffix);
      row.appendChild(weightWrap);
    }

    if (currentSetType === 'timed' || currentSetType === 'cardio') {
      // Support both saved { seconds } and in-progress { minutes, secs }
      var initMins = (item.minutes !== undefined) ? item.minutes : '';
      var initSecs = (item.secs !== undefined) ? item.secs : '';
      if (initMins === '' && initSecs === '' && item.seconds !== undefined && item.seconds !== null) {
        initMins = Math.floor(Number(item.seconds) / 60);
        initSecs = Number(item.seconds) % 60;
      }

      var minsInput       = document.createElement('input');
      minsInput.type        = 'number';
      minsInput.className   = 'input-minutes';
      minsInput.placeholder = '0';
      minsInput.min         = '0';
      minsInput.max         = '600';
      minsInput.setAttribute('inputmode', 'numeric');
      minsInput.setAttribute('aria-label', 'Set ' + (i + 1) + ' minutes');
      minsInput.value       = initMins;

      var secsInput       = document.createElement('input');
      secsInput.type        = 'number';
      secsInput.className   = 'input-seconds';
      secsInput.placeholder = '0';
      secsInput.min         = '0';
      secsInput.max         = '59';
      secsInput.setAttribute('inputmode', 'numeric');
      secsInput.setAttribute('aria-label', 'Set ' + (i + 1) + ' seconds');
      secsInput.value       = initSecs;

      row.appendChild(minsInput);
      row.appendChild(secsInput);
    }

    if (currentSetType === 'cardio') {
      var distWrap = document.createElement('div');
      distWrap.className = 'log-weight-wrap';

      var distInput       = document.createElement('input');
      distInput.type        = 'number';
      distInput.className   = 'input-distance';
      distInput.placeholder = '0';
      distInput.min         = '0';
      distInput.max         = '1000';
      distInput.step        = '0.1';
      distInput.setAttribute('inputmode', 'decimal');
      distInput.setAttribute('aria-label', 'Set ' + (i + 1) + ' distance');
      distInput.value       = (item.distance !== undefined && item.distance !== null) ? item.distance : '';

      var distSuffix = document.createElement('span');
      distSuffix.className   = 'log-distance-unit log-weight-unit';
      distSuffix.textContent = distUnit;

      distWrap.appendChild(distInput);
      distWrap.appendChild(distSuffix);
      row.appendChild(distWrap);
    }

    container.appendChild(row);
  }
}

// -- Log page UI helpers (synced to existing form controls) --

function syncCategoryChips() {
  var value = document.getElementById('category').value;
  document.querySelectorAll('#logCategoryChips .log-chip').forEach(function (chip) {
    var active = chip.dataset.value === value;
    chip.classList.toggle('active', active);
    chip.setAttribute('aria-pressed', String(active));
  });
}

function syncUnitToggle() {
  var value = document.getElementById('unit').value;
  document.querySelectorAll('#logUnitToggle .log-seg-btn').forEach(function (btn) {
    var active = btn.dataset.value === value;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  // Update unit suffix inside rendered set rows
  document.querySelectorAll('#setsContainer .log-weight-unit').forEach(function (el) {
    if (el.classList.contains('log-distance-unit')) {
      el.textContent = getDistanceUnit(value);
    } else {
      el.textContent = value;
    }
  });
}

// Exercise picker search, ranking, and accessible listbox behavior.
function tidyExerciseName(name) {
  return String(name || '').trim().replace(/\s+/g, ' ');
}

function normalizeExerciseSuggestion(name) {
  return tidyExerciseName(name).toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function rankExerciseSuggestion(query, item) {
  var name = normalizeExerciseSuggestion(item.name);
  var terms = [name].concat((item.aliases || []).map(normalizeExerciseSuggestion));
  if (terms.some(function (term) { return term === query; })) { return { tier: 0 }; }
  if (name.indexOf(query) === 0) { return { tier: 1 }; }
  if (terms.some(function (term) {
    return term.split(' ').some(function (word) { return word.indexOf(query) === 0; });
  })) { return { tier: 2 }; }
  if (terms.some(function (term) { return term.indexOf(query) !== -1; })) { return { tier: 3 }; }
  return null;
}

function getRecentExerciseSuggestions() {
  var seen = Object.create(null);
  var recent = [];
  cachedEntries.forEach(function (entry) {
    var key = normalizeExerciseSuggestion(entry.exercise);
    if (!key || seen[key]) { return; }
    seen[key] = true;

    var catalogItem = EXERCISE_CATALOG.find(function (item) {
      return normalizeExerciseSuggestion(item.name) === key;
    });
    if (catalogItem) {
      recent.push({ kind: 'catalog', name: catalogItem.name });
    } else {
      recent.push({ kind: 'yours', name: entry.exercise });
    }
  });
  return recent.slice(0, 5);
}

function getExerciseSuggestions(rawQuery) {
  var query = normalizeExerciseSuggestion(rawQuery);
  if (!query) {
    return getRecentExerciseSuggestions();
  }

  var matches = [];
  EXERCISE_CATALOG.forEach(function (item, index) {
    var rank = rankExerciseSuggestion(query, item);
    if (rank) {
      matches.push({
        kind: 'catalog',
        name: item.name,
        rank: rank,
        order: index
      });
    }
  });

  var ownNames = Object.create(null);
  cachedEntries.forEach(function (entry) {
    var key = normalizeExerciseSuggestion(entry.exercise);
    if (!key || ownNames[key]) { return; }
    ownNames[key] = entry;
    if (EXERCISE_CATALOG.some(function (item) {
      return normalizeExerciseSuggestion(item.name) === key;
    })) { return; }

    var ownItem = { name: entry.exercise };
    var rank = rankExerciseSuggestion(query, ownItem);
    if (rank) {
      matches.push({
        kind: 'yours',
        name: entry.exercise,
        rank: rank,
        order: EXERCISE_CATALOG.length + matches.length
      });
    }
  });

  matches.sort(function (left, right) {
    if (left.rank.tier !== right.rank.tier) { return left.rank.tier - right.rank.tier; }
    if ((left.kind === 'yours') !== (right.kind === 'yours')) { return left.kind === 'yours' ? -1 : 1; }
    return left.order - right.order;
  });
  return matches.slice(0, 8);
}

var exerciseSuggestionItems = [];
var exerciseSuggestionActiveIndex = -1;

function closeExerciseSuggestions() {
  document.getElementById('exerciseSuggestionPanel').hidden = true;
  document.getElementById('exerciseName').setAttribute('aria-expanded', 'false');
  document.getElementById('exerciseName').removeAttribute('aria-activedescendant');
  exerciseSuggestionActiveIndex = -1;
}

function setExerciseSuggestionActive(index) {
  var listbox = document.getElementById('exerciseSuggestions');
  var options = listbox.querySelectorAll('[role="option"]');
  exerciseSuggestionActiveIndex = index;
  options.forEach(function (option, optionIndex) {
    var active = optionIndex === index;
    option.classList.toggle('is-active', active);
    option.setAttribute('aria-selected', String(active));
  });

  var input = document.getElementById('exerciseName');
  if (index >= 0 && exerciseSuggestionItems[index]) {
    input.setAttribute('aria-activedescendant', 'exercise-option-' + index);
    options[index].scrollIntoView({ block: 'nearest' });
  } else {
    input.removeAttribute('aria-activedescendant');
  }
}

function renderExerciseSuggestions() {
  var input = document.getElementById('exerciseName');
  var panel = document.getElementById('exerciseSuggestionPanel');
  var hint = document.getElementById('exerciseSuggestionHint');
  var listbox = document.getElementById('exerciseSuggestions');
  var rawQuery = input.value;
  var query = normalizeExerciseSuggestion(rawQuery);
  if (editingId !== null) {
    closeExerciseSuggestions();
    return;
  }

  var candidates = getExerciseSuggestions(rawQuery);
  var tidyQuery = tidyExerciseName(rawQuery);

  exerciseSuggestionItems = candidates.slice();
  var exactName = candidates.some(function (item) {
    return normalizeExerciseSuggestion(item.name) === query;
  });
  if (tidyQuery && !exactName) {
    exerciseSuggestionItems.push({ kind: 'new', name: tidyQuery });
  }

  hint.hidden = true;
  hint.textContent = '';

  listbox.textContent = '';
  if (!exerciseSuggestionItems.length) {
    closeExerciseSuggestions();
    return;
  }

  exerciseSuggestionItems.forEach(function (item, index) {
    var option = document.createElement('div');
    option.id = 'exercise-option-' + index;
    option.className = 'log-exercise-option';
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', 'false');
    option.dataset.index = String(index);

    var label = document.createElement('span');
    label.textContent = item.kind === 'new'
      ? 'Add "' + item.name + '" as a new exercise'
      : item.name;
    option.appendChild(label);

    if (item.kind === 'yours') {
      var tag = document.createElement('span');
      tag.className = 'log-exercise-yours';
      tag.textContent = 'Yours';
      option.appendChild(tag);
    }
    listbox.appendChild(option);
  });

  panel.hidden = false;
  input.setAttribute('aria-expanded', 'true');
  input.removeAttribute('aria-activedescendant');
  if (window.innerWidth < 900) {
    window.requestAnimationFrame(function () {
      if (!panel.hidden) { panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    });
  }
}

function chooseExerciseSuggestion(index) {
  var item = exerciseSuggestionItems[index];
  if (!item) { return; }

  var input = document.getElementById('exerciseName');
  input.value = item.name;
  closeExerciseSuggestions();
  scheduleLastTimeUpdate();
}

function getExerciseNameForSave() {
  var name = tidyExerciseName(document.getElementById('exerciseName').value);
  var key = normalizeExerciseSuggestion(name);
  var catalogItem = EXERCISE_CATALOG.find(function (item) {
    return normalizeExerciseSuggestion(item.name) === key;
  });
  if (catalogItem) { return catalogItem.name; }

  var ownEntry = cachedEntries.find(function (entry) {
    return normalizeExerciseSuggestion(entry.exercise) === key;
  });
  return ownEntry ? ownEntry.exercise : name;
}

var savedNoticeTimer = null;
function showSavedNotice(msg) {
  var el = document.getElementById('logSavedNotice');
  if (!el) { return; }
  el.textContent = msg || 'Saved';
  el.hidden = false;
  if (savedNoticeTimer) { clearTimeout(savedNoticeTimer); }
  savedNoticeTimer = setTimeout(function () {
    el.hidden = true;
    el.textContent = '';
  }, 2000);
}

// Re-render all workout lists from cachedEntries so editing highlights stay in sync
function rerenderAllListsFromCache() {
  renderHistoryPage(cachedEntries);
  var todayEntries = cachedEntries.filter(function (e) { return e.date === todayISO(); });
  renderTodayPage(todayEntries);
  renderTodayInLog(todayEntries);
  renderProgressPage(cachedEntries);
}

// Wire category chips → hidden #category select
document.querySelectorAll('#logCategoryChips .log-chip').forEach(function (chip) {
  chip.addEventListener('click', function () {
    var sel = document.getElementById('category');
    categoryManuallyChosen = true;
    sel.value = this.dataset.value;
    sel.dispatchEvent(new Event('change'));
  });
});

function clearCategoryInvalid() {
  var chips = document.getElementById('logCategoryChips');
  if (chips) { chips.classList.remove('is-invalid'); }
}

document.getElementById('category').addEventListener('change', function () {
  clearCategoryInvalid();
  syncCategoryChips();
  applySmartDefaultType();
});

var exerciseNameInput = document.getElementById('exerciseName');
exerciseNameInput.addEventListener('focus', function () {
  if (editingId === null) { renderExerciseSuggestions(); }
});
exerciseNameInput.addEventListener('input', scheduleLastTimeUpdate);
exerciseNameInput.addEventListener('input', function () {
  if (editingId !== null) {
    closeExerciseSuggestions();
    return;
  }
  applySmartDefaultType();
  exerciseSuggestionActiveIndex = -1;
  renderExerciseSuggestions();
});
exerciseNameInput.addEventListener('keydown', function (event) {
  if (editingId !== null) { return; }
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    if (document.getElementById('exerciseSuggestionPanel').hidden) {
      renderExerciseSuggestions();
    }
    setExerciseSuggestionActive(Math.min(
      exerciseSuggestionActiveIndex + 1,
      exerciseSuggestionItems.length - 1
    ));
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    if (document.getElementById('exerciseSuggestionPanel').hidden) {
      renderExerciseSuggestions();
    }
    setExerciseSuggestionActive(
      exerciseSuggestionActiveIndex < 0
        ? exerciseSuggestionItems.length - 1
        : Math.max(0, exerciseSuggestionActiveIndex - 1)
    );
  } else if (event.key === 'Enter' && !document.getElementById('exerciseSuggestionPanel').hidden) {
    event.preventDefault();
    if (exerciseSuggestionItems.length) {
      chooseExerciseSuggestion(exerciseSuggestionActiveIndex >= 0 ? exerciseSuggestionActiveIndex : 0);
    }
  } else if (event.key === 'Escape' && !document.getElementById('exerciseSuggestionPanel').hidden) {
    event.preventDefault();
    event.stopPropagation();
    closeExerciseSuggestions();
  }
});

document.getElementById('exerciseSuggestions').addEventListener('mousedown', function (event) {
  if (event.target.closest('[role="option"]')) { event.preventDefault(); }
});
document.getElementById('exerciseSuggestions').addEventListener('click', function (event) {
  var option = event.target.closest('[role="option"]');
  if (option) { chooseExerciseSuggestion(Number(option.dataset.index)); }
});
document.addEventListener('click', function (event) {
  var picker = document.querySelector('.log-exercise-picker');
  if (picker && !picker.contains(event.target)) { closeExerciseSuggestions(); }
});

document.getElementById('copyLastTimeSets').addEventListener('click', copyLastTimeEntrySets);

// Wire exercise type segmented control
document.querySelectorAll('#logTypeToggle .log-seg-btn').forEach(function (btn) {
  btn.addEventListener('click', function () {
    setExerciseType(this.dataset.type, true);
  });
});

// Wire unit segmented toggle → hidden #unit select
document.querySelectorAll('#logUnitToggle .log-seg-btn').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var sel = document.getElementById('unit');
    sel.value = this.dataset.value;
    sel.dispatchEvent(new Event('change'));
  });
});

// Wire sets stepper buttons → #numSets input (1 to 30)
document.getElementById('logSetsMinus').addEventListener('click', function () {
  var input = document.getElementById('numSets');
  var current = parseInt(input.value, 10);
  if (!Number.isInteger(current)) { current = 1; }
  var next = Math.max(1, current - 1);
  input.value = next;
  input.dispatchEvent(new Event('input'));
});

document.getElementById('logSetsPlus').addEventListener('click', function () {
  var input = document.getElementById('numSets');
  var current = parseInt(input.value, 10);
  if (!Number.isInteger(current)) { current = 1; }
  var next = Math.min(30, current + 1);
  input.value = next;
  input.dispatchEvent(new Event('input'));
});

// -- Rendering --

// Fetches entries from Supabase and populates all three list containers:
//   #entryList      — History page (filters, month dividers, pagination)
//   #entryListToday — Today page  (redesigned stats + grouped cards)
//   #todayInLog     — Log page sidebar (today only, grouped compact cards)
// Called after login and after every successful write.
async function loadAndRender() {
  entriesLoaded = false;
  entriesLoadFailed = false;
  renderSettings(currentUser);
  renderHome();
  renderTodaySkeleton();
  renderHistorySkeleton();
  renderProgressSkeleton();

  var entries = await fetchEntries();
  if (entries === null) {
    entriesLoaded = false;
    entriesLoadFailed = true;
    renderSettings(currentUser);
    renderHome();
    renderTodayError();
    renderHistoryError();
    renderProgressError();
    return;
  }
  cachedEntries = entries;
  entriesLoaded = true;
  entriesLoadFailed = false;
  renderSettings(currentUser);
  renderHome();
  renderLastTimeCard();

  renderHistoryPage(entries);

  var todayEntries = entries.filter(function (e) { return e.date === todayISO(); });
  renderTodayPage(todayEntries);
  renderTodayInLog(todayEntries);
  renderProgressPage(entries);
}

// =============================================================
// -- Progress page (#progress) --
// =============================================================

var progressExerciseKey    = '';
var progressExerciseFilter = '';
var progressRange          = '3M';
var progressUnit           = null; // initialized lazily from loadUnit()
var progressMetricByType   = {
  strength:   'topWeight',
  bodyweight: 'bestReps',
  timed:      'longestHold',
  cardio:     'duration'
};

var PROGRESS_METRICS = {
  strength: [
    { key: 'topWeight', label: 'Top weight' },
    { key: 'est1rm',    label: 'Est. 1RM' },
    { key: 'volume',    label: 'Volume' }
  ],
  bodyweight: [
    { key: 'bestReps',  label: 'Best reps in a set' },
    { key: 'totalReps', label: 'Total reps' }
  ],
  timed: [
    { key: 'longestHold', label: 'Longest hold' },
    { key: 'totalTime',   label: 'Total time' }
  ],
  cardio: [
    { key: 'duration', label: 'Duration' },
    { key: 'distance', label: 'Distance' },
    { key: 'pace',     label: 'Pace' }
  ]
};

function normalizeExerciseKey(name) {
  return String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function convertWeight(val, fromUnit, toUnit) {
  var num = Number(val) || 0;
  if (fromUnit === toUnit) { return round1(num); }
  if (fromUnit === 'kg' && toUnit === 'lbs') { return round1(num * 2.20462); }
  if (fromUnit === 'lbs' && toUnit === 'kg') { return round1(num / 2.20462); }
  return round1(num);
}

function convertDistance(val, fromUnit, toUnit) {
  var num = Number(val) || 0;
  if (fromUnit === toUnit) { return round1(num); }
  if (fromUnit === 'kg' && toUnit === 'lbs') { return round1(num * 0.621371); }
  if (fromUnit === 'lbs' && toUnit === 'kg') { return round1(num / 0.621371); }
  return round1(num);
}

function isWithinLastDays(isoDate, days) {
  var d = parseISODateLocal(isoDate);
  var now = new Date();
  var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  var diffDays = (today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24);
  return diffDays >= 0 && diffDays <= days;
}

function getRangeCutoffISO(range) {
  if (range === 'All') { return null; }
  var now = new Date();
  var d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (range === '4W') { d.setDate(d.getDate() - 28); }
  else if (range === '3M') { d.setDate(d.getDate() - 90); }
  else if (range === '6M') { d.setDate(d.getDate() - 180); }
  else if (range === '1Y') { d.setDate(d.getDate() - 365); }
  var mm = String(d.getMonth() + 1).padStart(2, '0');
  var dd = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + mm + '-' + dd;
}

function formatProgressShortDate(iso) {
  return parseISODateLocal(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function formatMetricValue(metricKey, val, unit) {
  if (val === null || val === undefined || !Number.isFinite(val)) { return '-'; }
  var distUnit = getDistanceUnit(unit);
  if (metricKey === 'topWeight' || metricKey === 'est1rm') {
    return round1(val).toLocaleString() + ' ' + unit;
  }
  if (metricKey === 'volume') {
    return Math.round(val).toLocaleString() + ' ' + unit;
  }
  if (metricKey === 'bestReps' || metricKey === 'totalReps') {
    return Math.round(val) + ' reps';
  }
  if (metricKey === 'longestHold' || metricKey === 'totalTime' || metricKey === 'duration') {
    return formatTotalTime(val);
  }
  if (metricKey === 'distance') {
    return round1(val) + ' ' + distUnit;
  }
  if (metricKey === 'pace') {
    var secsPerUnit = Math.round(val * 60);
    return formatDuration(secsPerUnit) + ' /' + distUnit;
  }
  return String(round1(val));
}

function renderProgressSkeleton() {
  var stateEl   = document.getElementById('progressState');
  var contentEl = document.getElementById('progressContent');
  if (contentEl) { contentEl.hidden = true; }
  if (!stateEl)  { return; }
  stateEl.innerHTML = '';

  for (var i = 0; i < 3; i++) {
    var card = document.createElement('div');
    card.className = 'today-skeleton-card';
    card.setAttribute('aria-hidden', 'true');
    var l1 = document.createElement('div');
    l1.className = 'today-skeleton-line short';
    var l2 = document.createElement('div');
    l2.className = 'today-skeleton-line med';
    var l3 = document.createElement('div');
    l3.className = 'today-skeleton-line full';
    card.appendChild(l1);
    card.appendChild(l2);
    card.appendChild(l3);
    stateEl.appendChild(card);
  }
}

function renderProgressError() {
  var stateEl   = document.getElementById('progressState');
  var contentEl = document.getElementById('progressContent');
  if (contentEl) { contentEl.hidden = true; }
  if (!stateEl)  { return; }
  stateEl.innerHTML = '';

  var banner = document.createElement('div');
  banner.className = 'today-error-banner';
  banner.setAttribute('role', 'alert');

  var msg = document.createElement('span');
  msg.textContent = 'Could not load your workouts. Please try again.';

  var retryBtn = document.createElement('button');
  retryBtn.type        = 'button';
  retryBtn.className   = 'today-retry-btn';
  retryBtn.textContent = 'Try again';
  retryBtn.addEventListener('click', function () { loadAndRender(); });

  banner.appendChild(msg);
  banner.appendChild(retryBtn);
  stateEl.appendChild(banner);
}

// Compute daily aggregated stats for a single exercise in the chosen unit
function computeExerciseDailyData(exerciseEntries, type, targetUnit) {
  var byDate = {};
  exerciseEntries.forEach(function (entry) {
    if (!byDate[entry.date]) { byDate[entry.date] = []; }
    byDate[entry.date].push(entry);
  });

  var datesAsc = Object.keys(byDate).sort();
  return datesAsc.map(function (date) {
    var list = byDate[date];
    var topWeight = null, topWeightReps = 0, est1rm = null, volume = 0;
    var bestReps = 0, totalReps = 0;
    var longestHold = 0, totalTime = 0;
    var duration = 0, distance = 0, hasDistance = false;

    list.forEach(function (entry) {
      var sets = entry.sets || [];
      sets.forEach(function (s) {
        var kind = s.kind || 'strength';
        if (kind === 'strength') {
          var w = convertWeight(s.weight, entry.unit, targetUnit);
          var r = Number(s.reps) || 0;
          if (topWeight === null || w > topWeight || (w === topWeight && r > topWeightReps)) {
            topWeight = w;
            topWeightReps = r;
          }
          if (r >= 1 && r <= 12) {
            var e1 = round1(w * (1 + r / 30));
            if (est1rm === null || e1 > est1rm) { est1rm = e1; }
          }
          volume += w * r;
        } else if (kind === 'bodyweight') {
          var br = Number(s.reps) || 0;
          if (br > bestReps) { bestReps = br; }
          totalReps += br;
        } else if (kind === 'timed') {
          var ts = Number(s.seconds) || 0;
          if (ts > longestHold) { longestHold = ts; }
          totalTime += ts;
        } else if (kind === 'cardio') {
          var cs = Number(s.seconds) || 0;
          duration += cs;
          if (s.distance !== undefined && s.distance !== null && s.distance !== '') {
            var d = convertDistance(s.distance, entry.unit, targetUnit);
            distance += d;
            hasDistance = true;
          }
        }
      });
    });

    var pace = (hasDistance && distance > 0) ? (duration / 60) / distance : null;

    return {
      date: date,
      entries: list,
      topWeight: topWeight,
      topWeightReps: topWeightReps,
      est1rm: est1rm,
      volume: round1(volume),
      bestReps: bestReps,
      totalReps: totalReps,
      longestHold: longestHold,
      totalTime: totalTime,
      duration: duration,
      distance: hasDistance ? round1(distance) : null,
      pace: pace
    };
  });
}

function getMetricValFromDay(day, metricKey) {
  return (day && day[metricKey] !== undefined) ? day[metricKey] : null;
}

function isBetterMetric(metricKey, candidate, best) {
  if (candidate === null || !Number.isFinite(candidate)) { return false; }
  if (best === null || !Number.isFinite(best)) { return true; }
  if (metricKey === 'pace') { return candidate < best; } // faster pace = fewer mins per km/mi
  return candidate > best;
}

function renderProgressPage(allEntries) {
  var stateEl   = document.getElementById('progressState');
  var contentEl = document.getElementById('progressContent');
  if (!stateEl || !contentEl) { return; }

  allEntries = allEntries || [];
  if (progressUnit === null) { progressUnit = loadUnit(); }

  if (allEntries.length === 0) {
    contentEl.hidden = true;
    stateEl.innerHTML = '';

    var empty = document.createElement('div');
    empty.className = 'today-empty-state';
    empty.innerHTML =
      '<svg class="today-empty-icon" width="44" height="44" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /></svg>';

    var title = document.createElement('p');
    title.className   = 'today-empty-title';
    title.textContent = 'Log a workout to see your progress';

    var btn = document.createElement('a');
    btn.href        = '#log';
    btn.className   = 'today-cta-btn';
    btn.textContent = 'Log workout';

    empty.appendChild(title);
    empty.appendChild(btn);
    stateEl.appendChild(empty);
    return;
  }

  stateEl.innerHTML = '';
  contentEl.hidden  = false;

  // Group entries by normalized exercise name (fetchEntries is newest-first)
  var exMap = {};
  var exOrder = [];
  allEntries.forEach(function (entry) {
    var key = normalizeExerciseKey(entry.exercise);
    if (!key) { return; }
    if (!exMap[key]) {
      exMap[key] = { key: key, name: entry.exercise.trim(), entries: [] };
      exOrder.push(key);
    }
    exMap[key].entries.push(entry);
  });

  if (exOrder.length === 0) { return; }

  if (!progressExerciseKey || !exMap[progressExerciseKey]) {
    progressExerciseKey = exOrder[0];
  }

  // Populate searchable exercise select
  var selectEl = document.getElementById('progressExerciseSelect');
  var filterQ  = progressExerciseFilter.trim().toLowerCase();
  var filteredKeys = exOrder.filter(function (k) {
    return !filterQ || exMap[k].name.toLowerCase().indexOf(filterQ) !== -1;
  });
  if (filteredKeys.length === 0) { filteredKeys = exOrder; }

  selectEl.innerHTML = '';
  filteredKeys.forEach(function (k) {
    var opt = document.createElement('option');
    opt.value       = k;
    opt.textContent = exMap[k].name;
    selectEl.appendChild(opt);
  });
  if (filteredKeys.indexOf(progressExerciseKey) !== -1) {
    selectEl.value = progressExerciseKey;
  } else {
    progressExerciseKey = filteredKeys[0];
    selectEl.value = progressExerciseKey;
  }

  // Sync unit toggle & range chips
  document.querySelectorAll('#progressUnitToggle .log-seg-btn').forEach(function (btn) {
    var active = btn.dataset.unit === progressUnit;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll('#progressRangeChips .progress-chip').forEach(function (btn) {
    var active = btn.dataset.range === progressRange;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  // Determine exercise type from most recent entry
  var chosen = exMap[progressExerciseKey];
  var latestEntry = chosen.entries[0];
  var type = (latestEntry.sets && latestEntry.sets[0] && latestEntry.sets[0].kind) ? latestEntry.sets[0].kind : 'strength';

  // Render metric chips for this type
  var metrics = PROGRESS_METRICS[type] || PROGRESS_METRICS.strength;
  var activeMetric = progressMetricByType[type] || metrics[0].key;
  if (!metrics.some(function (m) { return m.key === activeMetric; })) {
    activeMetric = metrics[0].key;
    progressMetricByType[type] = activeMetric;
  }

  var metricContainer = document.getElementById('progressMetricChips');
  metricContainer.innerHTML = '';
  metrics.forEach(function (m) {
    var chip = document.createElement('button');
    chip.type      = 'button';
    chip.className = 'progress-chip' + (m.key === activeMetric ? ' active' : '');
    chip.textContent = m.label;
    chip.setAttribute('aria-pressed', String(m.key === activeMetric));
    chip.addEventListener('click', function () {
      progressMetricByType[type] = m.key;
      renderProgressPage(cachedEntries);
    });
    metricContainer.appendChild(chip);
  });

  // Compute all daily data (for PRs & recent sessions) and range-filtered data (for chart)
  var allDays = computeExerciseDailyData(chosen.entries, type, progressUnit);
  var cutoff  = getRangeCutoffISO(progressRange);
  var rangeDays = allDays.filter(function (day) {
    return !cutoff || day.date >= cutoff;
  });

  var metricObj = metrics.find(function (m) { return m.key === activeMetric; }) || metrics[0];
  document.getElementById('progressChartTitle').textContent = chosen.name + ' \u2014 ' + metricObj.label;
  document.getElementById('progressChartSub').textContent   = rangeDays.length + (rangeDays.length === 1 ? ' session' : ' sessions') + ' in range';

  // Build points for the selected metric
  var points = [];
  rangeDays.forEach(function (day) {
    var v = getMetricValFromDay(day, activeMetric);
    if (v !== null && Number.isFinite(v)) {
      points.push({ date: day.date, value: v });
    }
  });

  renderProgressChart(points, activeMetric, metricObj.label, chosen.name);
  renderProgressPRCards(allDays, type, progressUnit);
  renderProgressRecentSessions(allDays, activeMetric, progressUnit);
}

function renderProgressChart(points, metricKey, metricLabel, exerciseName) {
  var wrap    = document.getElementById('progressChartWrap');
  var noteEl  = document.getElementById('progressChartNote');
  var tooltip = document.getElementById('progressTooltip');
  wrap.innerHTML = '';
  noteEl.hidden  = true;
  tooltip.hidden = true;

  if (points.length === 0) {
    var emptyMsg = document.createElement('p');
    emptyMsg.className   = 'progress-chart-empty';
    emptyMsg.textContent = 'No data in this range';
    wrap.appendChild(emptyMsg);
    return;
  }

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var W = 680, H = 260;
  var padL = 56, padR = 20, padT = 20, padB = 34;
  var plotW = W - padL - padR;
  var plotH = H - padT - padB;

  var vals = points.map(function (p) { return p.value; });
  var minV = Math.min.apply(null, vals);
  var maxV = Math.max.apply(null, vals);
  if (minV === maxV) {
    var spread = Math.max(1, Math.abs(minV) * 0.1);
    minV = Math.max(0, minV - spread);
    maxV = maxV + spread;
  } else {
    var pad = (maxV - minV) * 0.12;
    minV = Math.max(0, minV - pad);
    maxV = maxV + pad;
  }

  function xAt(i) {
    if (points.length === 1) { return padL + plotW / 2; }
    return padL + (i / (points.length - 1)) * plotW;
  }
  function yAt(v) {
    return padT + plotH - ((v - minV) / (maxV - minV)) * plotH;
  }

  var svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  svg.setAttribute('class', 'progress-svg');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label',
    exerciseName + ' ' + metricLabel + ' chart across ' + points.length +
    ' sessions, from ' + formatMetricValue(metricKey, points[0].value, progressUnit) +
    ' to ' + formatMetricValue(metricKey, points[points.length - 1].value, progressUnit));

  // Horizontal grid lines + Y axis labels (4 steps)
  var ySteps = 4;
  for (var gi = 0; gi <= ySteps; gi++) {
    var gv = minV + (gi / ySteps) * (maxV - minV);
    var gy = yAt(gv);

    var line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('x1', padL);
    line.setAttribute('x2', W - padR);
    line.setAttribute('y1', gy);
    line.setAttribute('y2', gy);
    line.setAttribute('class', 'progress-grid-line');
    svg.appendChild(line);

    var lbl = document.createElementNS(SVG_NS, 'text');
    lbl.setAttribute('x', padL - 8);
    lbl.setAttribute('y', gy + 4);
    lbl.setAttribute('text-anchor', 'end');
    lbl.setAttribute('class', 'progress-axis-label');
    lbl.textContent = (metricKey === 'duration' || metricKey === 'totalTime' || metricKey === 'longestHold')
      ? formatTotalTime(gv)
      : (metricKey === 'pace' ? formatDuration(Math.round(gv * 60)) : String(round1(gv)));
    svg.appendChild(lbl);
  }

  // X axis labels (thinned to max ~6 labels)
  var labelStep = Math.max(1, Math.ceil(points.length / 6));
  points.forEach(function (p, i) {
    if (i % labelStep !== 0 && i !== points.length - 1) { return; }
    var xLbl = document.createElementNS(SVG_NS, 'text');
    xLbl.setAttribute('x', xAt(i));
    xLbl.setAttribute('y', H - 10);
    xLbl.setAttribute('text-anchor', 'middle');
    xLbl.setAttribute('class', 'progress-axis-label');
    xLbl.textContent = formatProgressShortDate(p.date);
    svg.appendChild(xLbl);
  });

  // Polyline & subtle area fill when >= 2 points
  if (points.length >= 2) {
    var polyPoints = points.map(function (p, i) { return xAt(i) + ',' + yAt(p.value); }).join(' ');
    var areaPoints = padL + ',' + (padT + plotH) + ' ' + polyPoints + ' ' + (padL + plotW) + ',' + (padT + plotH);

    var area = document.createElementNS(SVG_NS, 'polygon');
    area.setAttribute('points', areaPoints);
    area.setAttribute('class', 'progress-area');
    svg.appendChild(area);

    var polyline = document.createElementNS(SVG_NS, 'polyline');
    polyline.setAttribute('points', polyPoints);
    polyline.setAttribute('class', 'progress-line');
    svg.appendChild(polyline);
  }

  function showTooltip(dotEl, p) {
    tooltip.textContent = formatHistoryDateLabel(p.date) + ' \u00B7 ' + formatMetricValue(metricKey, p.value, progressUnit);
    tooltip.hidden = false;
    var wrapRect = wrap.getBoundingClientRect();
    var dotRect  = dotEl.getBoundingClientRect();
    var cardRect = wrap.parentElement.getBoundingClientRect();
    var leftPx = (dotRect.left - cardRect.left) + (dotRect.width / 2);
    var topPx  = (dotRect.top - cardRect.top);
    // Clamp horizontally within card
    leftPx = Math.max(60, Math.min(cardRect.width - 60, leftPx));
    tooltip.style.left = leftPx + 'px';
    tooltip.style.top  = Math.max(36, topPx) + 'px';
    void wrapRect;
  }

  // Interactive focusable dots
  points.forEach(function (p, i) {
    var cx = xAt(i);
    var cy = yAt(p.value);
    var dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('cx', cx);
    dot.setAttribute('cy', cy);
    dot.setAttribute('r', points.length === 1 ? 6 : 4.5);
    dot.setAttribute('class', 'progress-dot');
    dot.setAttribute('tabindex', '0');
    dot.setAttribute('role', 'button');
    dot.setAttribute('aria-label', formatHistoryDateLabel(p.date) + ': ' + formatMetricValue(metricKey, p.value, progressUnit));

    dot.addEventListener('mouseenter', function () { showTooltip(dot, p); });
    dot.addEventListener('focus',      function () { showTooltip(dot, p); });
    dot.addEventListener('click',      function () { showTooltip(dot, p); });
    dot.addEventListener('mouseleave', function () { tooltip.hidden = true; });
    dot.addEventListener('blur',       function () { tooltip.hidden = true; });

    svg.appendChild(dot);
  });

  wrap.appendChild(svg);

  if (points.length === 1) {
    noteEl.textContent = 'Log more sessions to see a trend';
    noteEl.hidden = false;
  }
}

function renderProgressPRCards(allDays, type, unit) {
  var grid = document.getElementById('progressPrGrid');
  grid.innerHTML = '';

  function findBest(metricKey) {
    var best = null, date = null, reps = 0;
    allDays.forEach(function (d) {
      var v = getMetricValFromDay(d, metricKey);
      if (isBetterMetric(metricKey, v, best)) {
        best = v;
        date = d.date;
        reps = d.topWeightReps || 0;
      }
    });
    return { value: best, date: date, reps: reps };
  }

  var lastDate = allDays.length ? allDays[allDays.length - 1].date : null;
  var cards = [];

  if (type === 'strength') {
    var hw  = findBest('topWeight');
    var e1  = findBest('est1rm');
    var vol = findBest('volume');
    cards = [
      { label: 'Heaviest weight', value: hw.value !== null ? formatMetricValue('topWeight', hw.value, unit) + ' (' + hw.reps + ' reps)' : '-', date: hw.date },
      { label: 'Best est. 1RM',   value: formatMetricValue('est1rm', e1.value, unit), date: e1.date },
      { label: 'Best volume',     value: formatMetricValue('volume', vol.value, unit), date: vol.date },
      { label: 'Sessions logged', value: String(allDays.length), date: null }
    ];
  } else if (type === 'bodyweight') {
    var br = findBest('bestReps');
    var tr = findBest('totalReps');
    cards = [
      { label: 'Best reps in a set', value: formatMetricValue('bestReps', br.value, unit), date: br.date },
      { label: 'Best total reps',    value: formatMetricValue('totalReps', tr.value, unit), date: tr.date },
      { label: 'Sessions logged',    value: String(allDays.length), date: null },
      { label: 'Last session',       value: lastDate ? formatHistoryDateLabel(lastDate) : '-', date: null }
    ];
  } else if (type === 'timed') {
    var lh = findBest('longestHold');
    var tt = findBest('totalTime');
    cards = [
      { label: 'Longest hold',    value: formatMetricValue('longestHold', lh.value, unit), date: lh.date },
      { label: 'Best total time', value: formatMetricValue('totalTime', tt.value, unit), date: tt.date },
      { label: 'Sessions logged', value: String(allDays.length), date: null },
      { label: 'Last session',    value: lastDate ? formatHistoryDateLabel(lastDate) : '-', date: null }
    ];
  } else {
    var dur  = findBest('duration');
    var dist = findBest('distance');
    var pace = findBest('pace');
    cards = [
      { label: 'Longest duration', value: formatMetricValue('duration', dur.value, unit), date: dur.date },
      { label: 'Longest distance', value: formatMetricValue('distance', dist.value, unit), date: dist.date },
      { label: 'Fastest pace',     value: formatMetricValue('pace', pace.value, unit), date: pace.date },
      { label: 'Sessions logged',  value: String(allDays.length), date: null }
    ];
  }

  cards.forEach(function (c) {
    var el = document.createElement('div');
    el.className = 'progress-pr-card';

    var top = document.createElement('div');
    top.className = 'progress-pr-top';

    var lbl = document.createElement('span');
    lbl.className   = 'progress-pr-label';
    lbl.textContent = c.label;
    top.appendChild(lbl);

    if (c.date && isWithinLastDays(c.date, 7)) {
      var badge = document.createElement('span');
      badge.className   = 'progress-new-pr';
      badge.textContent = 'New PR';
      top.appendChild(badge);
    }

    var val = document.createElement('div');
    val.className   = 'progress-pr-value';
    val.textContent = c.value;

    el.appendChild(top);
    el.appendChild(val);

    if (c.date) {
      var dt = document.createElement('div');
      dt.className   = 'progress-pr-date';
      dt.textContent = formatHistoryDateLabel(c.date);
      el.appendChild(dt);
    }

    grid.appendChild(el);
  });
}

function renderProgressRecentSessions(allDays, activeMetric, unit) {
  var list = document.getElementById('progressRecentList');
  list.innerHTML = '';

  // Determine overall PR value for the active metric to star PR days
  var bestVal = null;
  allDays.forEach(function (d) {
    var v = getMetricValFromDay(d, activeMetric);
    if (isBetterMetric(activeMetric, v, bestVal)) { bestVal = v; }
  });

  var recent = allDays.slice().reverse().slice(0, 10);
  recent.forEach(function (day) {
    var row = document.createElement('div');
    row.className = 'progress-session-row';

    var top = document.createElement('div');
    top.className = 'progress-session-top';

    var dateEl = document.createElement('span');
    dateEl.className   = 'progress-session-date';
    dateEl.textContent = formatHistoryDateLabel(day.date);

    var metricVal = getMetricValFromDay(day, activeMetric);
    var isPR = (bestVal !== null && metricVal !== null && metricVal === bestVal);

    var metricEl = document.createElement('span');
    metricEl.className = 'progress-session-metric';
    if (isPR) {
      var star = document.createElement('span');
      star.className   = 'progress-pr-star';
      star.setAttribute('aria-label', 'Personal record');
      star.textContent = '\u2605';
      metricEl.appendChild(star);
    }
    var valText = document.createElement('span');
    valText.textContent = formatMetricValue(activeMetric, metricVal, unit);
    metricEl.appendChild(valText);

    top.appendChild(dateEl);
    top.appendChild(metricEl);
    row.appendChild(top);

    var chips = document.createElement('div');
    chips.className = 'today-set-chips';
    var setIdx = 0;
    day.entries.forEach(function (entry) {
      (entry.sets || []).forEach(function (s) {
        setIdx += 1;
        var chip = document.createElement('span');
        chip.className = 'today-set-chip';

        var num = document.createElement('span');
        num.className   = 'today-set-num';
        num.textContent = String(setIdx);

        var txt = document.createElement('span');
        txt.textContent = formatSetText(s, entry.unit);

        chip.appendChild(num);
        chip.appendChild(txt);
        chips.appendChild(chip);
      });
    });
    row.appendChild(chips);

    list.appendChild(row);
  });
}

// Wire Progress controls
var progSearchEl = document.getElementById('progressExerciseSearch');
if (progSearchEl) {
  progSearchEl.addEventListener('input', function () {
    progressExerciseFilter = this.value;
    renderProgressPage(cachedEntries);
  });
}

var progSelectEl = document.getElementById('progressExerciseSelect');
if (progSelectEl) {
  progSelectEl.addEventListener('change', function () {
    progressExerciseKey = this.value;
    renderProgressPage(cachedEntries);
  });
}

document.querySelectorAll('#progressUnitToggle .log-seg-btn').forEach(function (btn) {
  btn.addEventListener('click', function () {
    progressUnit = this.dataset.unit;
    renderProgressPage(cachedEntries);
  });
});

document.querySelectorAll('#progressRangeChips .progress-chip').forEach(function (btn) {
  btn.addEventListener('click', function () {
    progressRange = this.dataset.range;
    renderProgressPage(cachedEntries);
  });
});

// -- History page (#history) state, helpers & renderer --

var historySearchQuery    = '';
var historyCategoryFilter = 'All';
var historyVisibleDays    = 10;
var historySearchTimer    = null;

function yesterdayISO() {
  var d = new Date();
  d.setDate(d.getDate() - 1);
  var mm = String(d.getMonth() + 1).padStart(2, '0');
  var dd = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + mm + '-' + dd;
}

function parseISODateLocal(iso) {
  var parts = iso.split('-');
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}

function formatHistoryDateLabel(iso) {
  if (iso === todayISO())     { return 'Today'; }
  if (iso === yesterdayISO()) { return 'Yesterday'; }
  return parseISODateLocal(iso).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function formatHistoryMonth(iso) {
  return parseISODateLocal(iso).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric'
  });
}

function syncHistoryFilterUI() {
  var searchEl = document.getElementById('historySearch');
  if (searchEl && searchEl.value !== historySearchQuery) {
    searchEl.value = historySearchQuery;
  }

  document.querySelectorAll('#historyCategoryChips .history-chip').forEach(function (chip) {
    var active = chip.dataset.category === historyCategoryFilter;
    chip.classList.toggle('active', active);
    chip.setAttribute('aria-pressed', String(active));
  });

  var clearBtn = document.getElementById('historyClearFilters');
  if (clearBtn) {
    var hasFilter = (historySearchQuery.trim() !== '' || historyCategoryFilter !== 'All');
    clearBtn.hidden = !hasFilter;
  }
}

function clearHistoryFilters() {
  historySearchQuery    = '';
  historyCategoryFilter = 'All';
  historyVisibleDays    = 10;
  syncHistoryFilterUI();
  renderHistoryPage(cachedEntries);
}

function renderHistorySkeleton() {
  var container   = document.getElementById('entryList');
  var filtersCard = document.getElementById('historyFiltersCard');
  var footer      = document.getElementById('historyFooter');
  if (filtersCard) { filtersCard.hidden = true; }
  if (footer)      { footer.hidden = true; }
  if (!container)  { return; }
  container.innerHTML = '';

  for (var i = 0; i < 3; i++) {
    var card = document.createElement('div');
    card.className = 'today-skeleton-card';
    card.setAttribute('aria-hidden', 'true');

    var l1 = document.createElement('div');
    l1.className = 'today-skeleton-line short';
    var l2 = document.createElement('div');
    l2.className = 'today-skeleton-line med';
    var l3 = document.createElement('div');
    l3.className = 'today-skeleton-line full';

    card.appendChild(l1);
    card.appendChild(l2);
    card.appendChild(l3);
    container.appendChild(card);
  }
}

function renderHistoryError() {
  var container   = document.getElementById('entryList');
  var filtersCard = document.getElementById('historyFiltersCard');
  var footer      = document.getElementById('historyFooter');
  if (filtersCard) { filtersCard.hidden = true; }
  if (footer)      { footer.hidden = true; }
  if (!container)  { return; }
  container.innerHTML = '';

  var banner = document.createElement('div');
  banner.className = 'today-error-banner';
  banner.setAttribute('role', 'alert');

  var msg = document.createElement('span');
  msg.textContent = 'Could not load your workouts. Please try again.';

  var retryBtn = document.createElement('button');
  retryBtn.type        = 'button';
  retryBtn.className   = 'today-retry-btn';
  retryBtn.textContent = 'Try again';
  retryBtn.addEventListener('click', function () { loadAndRender(); });

  banner.appendChild(msg);
  banner.appendChild(retryBtn);
  container.appendChild(banner);
}

function renderHistoryPage(allEntries) {
  var container   = document.getElementById('entryList');
  var summaryEl   = document.getElementById('historySummary');
  var filtersCard = document.getElementById('historyFiltersCard');
  var footer      = document.getElementById('historyFooter');
  var showingEl   = document.getElementById('historyShowingText');
  var showMoreBtn = document.getElementById('historyShowMore');
  if (!container) { return; }
  container.innerHTML = '';

  allEntries = allEntries || [];

  // Total counts across all workouts (before filters)
  if (allEntries.length === 0) {
    if (summaryEl)   { summaryEl.textContent = ''; }
    if (filtersCard) { filtersCard.hidden = true; }
    if (footer)      { footer.hidden = true; }

    var empty = document.createElement('div');
    empty.className = 'today-empty-state';
    empty.innerHTML =
      '<svg class="today-empty-icon" width="44" height="44" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="9" />' +
      '<polyline points="12 7 12 12 15 15" /></svg>';

    var emptyTitle = document.createElement('p');
    emptyTitle.className   = 'today-empty-title';
    emptyTitle.textContent = 'No workouts logged yet';

    var emptySub = document.createElement('p');
    emptySub.className   = 'today-empty-sub';
    emptySub.textContent = 'Log your first workout to start building your history';

    var emptyBtn = document.createElement('a');
    emptyBtn.href        = '#log';
    emptyBtn.className   = 'today-cta-btn';
    emptyBtn.textContent = 'Log workout';

    empty.appendChild(emptyTitle);
    empty.appendChild(emptySub);
    empty.appendChild(emptyBtn);
    container.appendChild(empty);
    return;
  }

  var allDatesSet = {};
  allEntries.forEach(function (e) { allDatesSet[e.date] = true; });
  var totalDays = Object.keys(allDatesSet).length;
  if (summaryEl) {
    var wWord = allEntries.length === 1 ? 'workout' : 'workouts';
    var dWord = totalDays === 1 ? 'day' : 'days';
    summaryEl.textContent = allEntries.length + ' ' + wWord + ' across ' + totalDays + ' ' + dWord;
  }

  if (filtersCard) { filtersCard.hidden = false; }
  syncHistoryFilterUI();

  // Apply search + category filters together
  var query = historySearchQuery.trim().toLowerCase();
  var filtered = allEntries.filter(function (entry) {
    if (historyCategoryFilter !== 'All' && entry.category !== historyCategoryFilter) {
      return false;
    }
    if (query && entry.exercise.toLowerCase().indexOf(query) === -1) {
      return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    if (footer) { footer.hidden = true; }
    var noMatch = document.createElement('div');
    noMatch.className = 'today-empty-state';

    var nmTitle = document.createElement('p');
    nmTitle.className   = 'today-empty-title';
    nmTitle.textContent = 'No workouts match your filters.';

    var clearBtn = document.createElement('button');
    clearBtn.type        = 'button';
    clearBtn.className   = 'today-cta-btn';
    clearBtn.textContent = 'Clear filters';
    clearBtn.addEventListener('click', clearHistoryFilters);

    noMatch.appendChild(nmTitle);
    noMatch.appendChild(clearBtn);
    container.appendChild(noMatch);
    return;
  }

  // Group filtered entries by date (preserving newest-first order)
  var dateGroups = {};
  var orderedDates = [];
  filtered.forEach(function (entry) {
    if (!dateGroups[entry.date]) {
      dateGroups[entry.date] = [];
      orderedDates.push(entry.date);
    }
    dateGroups[entry.date].push(entry);
  });

  var visibleDates = orderedDates.slice(0, historyVisibleDays);
  var lastMonthKey = null;

  visibleDates.forEach(function (date) {
    // Insert month divider whenever the month changes
    var monthKey = date.slice(0, 7);
    if (monthKey !== lastMonthKey) {
      lastMonthKey = monthKey;
      var monthHeading = document.createElement('h2');
      monthHeading.className   = 'history-month-heading';
      monthHeading.textContent = formatHistoryMonth(date);
      container.appendChild(monthHeading);
    }

    var section = document.createElement('div');
    section.className = 'history-date-group';

    var list = dateGroups[date];
    var totalSets = list.reduce(function (sum, e) {
      return sum + (e.sets ? e.sets.length : 0);
    }, 0);

    var heading = document.createElement('div');
    heading.className = 'history-date-heading';

    var dateLabel = document.createElement('span');
    dateLabel.className   = 'history-date-label';
    dateLabel.textContent = formatHistoryDateLabel(date);

    var dateSummary = document.createElement('span');
    dateSummary.className   = 'history-date-summary';
    var exWord  = list.length === 1 ? 'exercise' : 'exercises';
    var setWord = totalSets === 1 ? 'set' : 'sets';
    dateSummary.textContent = list.length + ' ' + exWord + ' \u00B7 ' + totalSets + ' ' + setWord;

    heading.appendChild(dateLabel);
    heading.appendChild(dateSummary);
    section.appendChild(heading);

    var grid = document.createElement('div');
    grid.className = 'history-cards-grid';
    list.forEach(function (entry) {
      grid.appendChild(buildTodayEntryCard(entry, true));
    });
    section.appendChild(grid);

    container.appendChild(section);
  });

  // Update footer: "Showing X of Y days" + "Show more"
  if (footer) {
    footer.hidden = false;
    var dayWord = orderedDates.length === 1 ? 'day' : 'days';
    if (showingEl) {
      showingEl.textContent = 'Showing ' + visibleDates.length + ' of ' + orderedDates.length + ' ' + dayWord;
    }
    if (showMoreBtn) {
      showMoreBtn.hidden = visibleDates.length >= orderedDates.length;
    }
  }
}

// Wire History search input (150ms debounce)
var historySearchInput = document.getElementById('historySearch');
if (historySearchInput) {
  historySearchInput.addEventListener('input', function () {
    var val = this.value;
    if (historySearchTimer) { clearTimeout(historySearchTimer); }
    historySearchTimer = setTimeout(function () {
      historySearchQuery = val;
      historyVisibleDays = 10;
      renderHistoryPage(cachedEntries);
    }, 150);
  });
}

// Filter Help answers without changing native details disclosure behavior.
function filterHelpQuestions() {
  var query = document.getElementById('helpSearch').value.trim().toLowerCase();
  var visibleCount = 0;

  document.querySelectorAll('#helpQuestions .help-section').forEach(function (section) {
    var sectionHasMatch = false;
    section.querySelectorAll('.help-question').forEach(function (question) {
      var summary = question.querySelector('summary');
      var answer = question.querySelector('.help-answer');
      var searchableText = (summary.textContent + ' ' + answer.textContent).toLowerCase();
      var matches = !query || searchableText.indexOf(query) !== -1;
      question.hidden = !matches;
      if (matches) {
        sectionHasMatch = true;
        visibleCount++;
      }
    });
    section.hidden = !sectionHasMatch;
  });

  document.getElementById('helpNoResults').hidden = visibleCount > 0;
}

var helpSearchInput = document.getElementById('helpSearch');
helpSearchInput.addEventListener('input', function () {
  if (helpSearchDebounceTimer) { clearTimeout(helpSearchDebounceTimer); }
  helpSearchDebounceTimer = setTimeout(filterHelpQuestions, 150);
});

document.getElementById('helpClearSearch').addEventListener('click', function () {
  if (helpSearchDebounceTimer) { clearTimeout(helpSearchDebounceTimer); }
  helpSearchInput.value = '';
  filterHelpQuestions();
  helpSearchInput.focus();
});

function configureHelpContact() {
  var message = document.getElementById('helpContactMessage');
  var link = document.getElementById('helpContactLink');
  var email = SUPPORT_EMAIL.trim();

  if (email) {
    link.href = 'mailto:' + email;
    link.textContent = 'Contact us';
    link.hidden = false;
    message.hidden = true;
  } else {
    link.textContent = '';
    link.hidden = true;
    message.textContent = 'Contact options are coming soon.';
    message.hidden = false;
  }
}

function configurePolicyDetails() {
  document.querySelectorAll('[data-policy-app-name]').forEach(function (name) {
    name.textContent = APP_NAME;
  });

  document.querySelectorAll('[data-policy-contact]').forEach(function (contact) {
    if (SUPPORT_EMAIL.trim()) {
      contact.href = 'mailto:' + SUPPORT_EMAIL.trim();
      contact.textContent = SUPPORT_EMAIL.trim();
    } else {
      contact.removeAttribute('href');
      contact.textContent = 'the contact details on the Help page';
    }
  });
}

configureHelpContact();
configurePolicyDetails();

// Wire History category filter chips
document.querySelectorAll('#historyCategoryChips .history-chip').forEach(function (chip) {
  chip.addEventListener('click', function () {
    historyCategoryFilter = this.dataset.category;
    historyVisibleDays    = 10;
    renderHistoryPage(cachedEntries);
  });
});

// Wire Clear filters link
var historyClearBtn = document.getElementById('historyClearFilters');
if (historyClearBtn) {
  historyClearBtn.addEventListener('click', clearHistoryFilters);
}

// Wire Show more button (+10 days each click)
var historyShowMoreBtn = document.getElementById('historyShowMore');
if (historyShowMoreBtn) {
  historyShowMoreBtn.addEventListener('click', function () {
    historyVisibleDays += 10;
    renderHistoryPage(cachedEntries);
  });
}

// -- Today page (#today) helpers & renderer --

function formatTotalTime(totalSeconds) {
  var total = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  if (total >= 3600) {
    var hrs  = Math.floor(total / 3600);
    var mins = Math.floor((total % 3600) / 60);
    return hrs + 'h ' + String(mins).padStart(2, '0') + 'm';
  }
  var m = Math.floor(total / 60);
  var s = total % 60;
  return m + ':' + String(s).padStart(2, '0');
}

function getEntryTypeLabel(entry) {
  var kind = (entry.sets && entry.sets[0] && entry.sets[0].kind) ? entry.sets[0].kind : 'strength';
  if (kind === 'bodyweight') { return 'Bodyweight'; }
  if (kind === 'timed')      { return 'Timed'; }
  if (kind === 'cardio')     { return 'Cardio'; }
  return 'Strength';
}

var homeLastEntry = null;

function parseHomeDate(dateString) {
  var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateString || ''));
  if (!match) { return null; }

  var year = Number(match[1]);
  var month = Number(match[2]);
  var day = Number(match[3]);
  var localDate = new Date(year, month - 1, day);
  if (localDate.getFullYear() !== year ||
      localDate.getMonth() !== month - 1 ||
      localDate.getDate() !== day) {
    return null;
  }

  return {
    year: year,
    month: month,
    day: day,
    ordinal: Math.floor(Date.UTC(year, month - 1, day) / 86400000)
  };
}

function formatHomeOrdinal(ordinal, options) {
  var date = new Date(ordinal * 86400000);
  return date.toLocaleDateString('en-GB', Object.assign({}, options, { timeZone: 'UTC' }));
}

function formatHomeEntryDate(dateString, todayOrdinal) {
  var parsed = parseHomeDate(dateString);
  if (!parsed) { return ''; }
  var age = todayOrdinal - parsed.ordinal;
  if (age === 0) { return 'Today'; }
  if (age === 1) { return 'Yesterday'; }
  return formatHomeOrdinal(parsed.ordinal, {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  });
}

function getHomeStreaks(dayOrdinals, todayOrdinal) {
  var sortedDays = Array.from(dayOrdinals).sort(function (a, b) { return a - b; });
  var days = new Set(sortedDays);
  var startDay = days.has(todayOrdinal) ? todayOrdinal : todayOrdinal - 1;
  var current = 0;
  while (days.has(startDay - current)) { current++; }

  var best = 0;
  var run = 0;
  var prior = null;
  sortedDays.forEach(function (ordinal) {
    run = (prior !== null && ordinal === prior + 1) ? run + 1 : 1;
    best = Math.max(best, run);
    prior = ordinal;
  });

  return { current: current, best: best };
}

function renderHome() {
  var loggedOutView = document.getElementById('homeLoggedOut');
  var loggedInView = document.getElementById('homeLoggedIn');
  loggedOutView.hidden = Boolean(currentUser);
  loggedInView.hidden = !currentUser;
  if (!currentUser) {
    homeLastEntry = null;
    return;
  }

  var now = new Date();
  var hour = now.getHours();
  var greeting = hour < 12 ? 'Good morning' : (hour < 18 ? 'Good afternoon' : 'Good evening');
  document.getElementById('homeGreeting').textContent = greeting;
  document.getElementById('homeFullDate').textContent = now.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  var loading = document.getElementById('homeLoading');
  var errorState = document.getElementById('homeErrorState');
  var dashboard = document.getElementById('homeDashboard');
  errorState.textContent = '';
  errorState.hidden = true;

  if (entriesLoadFailed) {
    loading.hidden = true;
    dashboard.hidden = true;
    var banner = document.createElement('div');
    banner.className = 'today-error-banner';
    banner.setAttribute('role', 'alert');
    var message = document.createElement('span');
    message.textContent = 'Could not load your workouts. Please try again.';
    var retryButton = document.createElement('button');
    retryButton.type = 'button';
    retryButton.className = 'today-retry-btn';
    retryButton.textContent = 'Try again';
    retryButton.addEventListener('click', function () { loadAndRender(); });
    banner.appendChild(message);
    banner.appendChild(retryButton);
    errorState.appendChild(banner);
    errorState.hidden = false;
    return;
  }

  if (!entriesLoaded) {
    loading.hidden = false;
    dashboard.hidden = true;
    return;
  }

  loading.hidden = true;
  dashboard.hidden = false;

  var nowParsed = parseHomeDate(todayISO());
  if (!nowParsed) { return; }
  var todayOrdinal = nowParsed.ordinal;
  var todayEntries = cachedEntries.filter(function (entry) {
    var parsed = parseHomeDate(entry.date);
    return parsed && parsed.ordinal === todayOrdinal;
  });
  var exerciseNames = new Set();
  todayEntries.forEach(function (entry) {
    exerciseNames.add(String(entry.exercise || '').trim().replace(/\s+/g, ' ').toLowerCase());
  });
  var todaySetCount = todayEntries.reduce(function (sum, entry) {
    return sum + (Array.isArray(entry.sets) ? entry.sets.length : 0);
  }, 0);

  var todaySummary = document.getElementById('homeTodaySummary');
  var todayPrimary = document.getElementById('homeTodayPrimary');
  var todaySecondary = document.getElementById('homeTodaySecondary');
  if (todayEntries.length) {
    var exerciseCount = exerciseNames.size;
    todaySummary.textContent =
      exerciseCount + (exerciseCount === 1 ? ' exercise' : ' exercises') + ' \u00B7 ' +
      todaySetCount + (todaySetCount === 1 ? ' set' : ' sets') + ' logged today';
    todayPrimary.textContent = 'Log another';
    todaySecondary.hidden = false;
  } else {
    todaySummary.textContent = 'Nothing logged yet today';
    todayPrimary.textContent = 'Log workout';
    todaySecondary.hidden = true;
  }

  var weekStart = todayOrdinal - ((now.getDay() + 6) % 7);
  var weekEntries = [];
  var workoutDays = new Set();
  var weekTimeSeconds = 0;
  cachedEntries.forEach(function (entry) {
    var parsed = parseHomeDate(entry.date);
    if (!parsed || parsed.ordinal < weekStart || parsed.ordinal > todayOrdinal) { return; }
    weekEntries.push(entry);
    workoutDays.add(parsed.ordinal);
    (Array.isArray(entry.sets) ? entry.sets : []).forEach(function (set) {
      var kind = set.kind || (entry.sets[0] && entry.sets[0].kind) || 'strength';
      if (kind === 'timed' || kind === 'cardio') {
        weekTimeSeconds += Number(set.seconds) || 0;
      }
    });
  });

  var weekStartLabel = formatHomeOrdinal(weekStart, { weekday: 'short', day: 'numeric', month: 'short' });
  var todayLabel = formatHomeOrdinal(todayOrdinal, { weekday: 'short', day: 'numeric', month: 'short' });
  document.getElementById('homeWeekRange').textContent = weekStartLabel + ' \u2013 ' + todayLabel;
  document.getElementById('homeWorkoutDays').textContent = String(workoutDays.size);
  document.getElementById('homeExercisesCount').textContent = String(weekEntries.length);
  document.getElementById('homeSetsCount').textContent = String(weekEntries.reduce(function (sum, entry) {
    return sum + (Array.isArray(entry.sets) ? entry.sets.length : 0);
  }, 0));
  document.getElementById('homeTimeCount').textContent = formatTotalTime(weekTimeSeconds);

  var weekStrip = document.getElementById('homeWeekStrip');
  weekStrip.textContent = '';
  var dayLetters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  for (var dayIndex = 0; dayIndex < 7; dayIndex++) {
    var ordinal = weekStart + dayIndex;
    var day = document.createElement('div');
    var isToday = ordinal === todayOrdinal;
    var isFuture = ordinal > todayOrdinal;
    var hasEntry = workoutDays.has(ordinal);
    day.className = 'home-week-day' +
      (hasEntry ? ' has-entry' : '') +
      (isToday ? ' is-today' : '') +
      (isFuture ? ' is-future' : '');
    day.setAttribute('aria-label',
      formatHomeOrdinal(ordinal, { weekday: 'long', day: 'numeric', month: 'long' }) +
      (hasEntry ? ', workout logged' : ', no workout'));
    var letter = document.createElement('span');
    letter.textContent = dayLetters[dayIndex];
    var dot = document.createElement('span');
    dot.className = 'home-week-dot';
    dot.setAttribute('aria-hidden', 'true');
    day.appendChild(letter);
    day.appendChild(dot);
    weekStrip.appendChild(day);
  }

  var allWorkoutDays = new Set();
  cachedEntries.forEach(function (entry) {
    var parsed = parseHomeDate(entry.date);
    if (parsed && parsed.ordinal <= todayOrdinal) { allWorkoutDays.add(parsed.ordinal); }
  });
  var streaks = getHomeStreaks(allWorkoutDays, todayOrdinal);
  document.getElementById('homeCurrentStreak').textContent =
    streaks.current + (streaks.current === 1 ? ' day' : ' days');
  document.getElementById('homeBestStreak').textContent =
    streaks.best + (streaks.best === 1 ? ' day' : ' days');
  var streakPrompt = document.getElementById('homeStreakPrompt');
  streakPrompt.textContent = streaks.current === 0 ? 'Start your streak today' : '';
  streakPrompt.hidden = streaks.current !== 0;

  var firstSteps = document.getElementById('homeFirstStepsCard');
  var historyCards = document.getElementById('homeHistoryCards');
  firstSteps.hidden = cachedEntries.length !== 0;
  historyCards.hidden = cachedEntries.length === 0;

  homeLastEntry = cachedEntries.length ? cachedEntries[0] : null;
  var lastCard = document.getElementById('homeLastWorkoutCard');
  if (!homeLastEntry) {
    lastCard.hidden = true;
    return;
  }

  lastCard.hidden = false;
  document.getElementById('homeLastWorkoutDate').textContent =
    formatHomeEntryDate(homeLastEntry.date, todayOrdinal);
  document.getElementById('homeLastWorkoutExercise').textContent = homeLastEntry.exercise || '';
  var categoryContainer = document.getElementById('homeLastWorkoutCategory');
  categoryContainer.textContent = '';
  var category = document.createElement('span');
  var categoryName = homeLastEntry.category || 'Other';
  category.className = 'log-cat-pill log-cat-' + categoryName.toLowerCase();
  category.textContent = categoryName;
  categoryContainer.appendChild(category);

  var setsContainer = document.getElementById('homeLastWorkoutSets');
  setsContainer.textContent = '';
  (Array.isArray(homeLastEntry.sets) ? homeLastEntry.sets : []).forEach(function (set) {
    var chip = document.createElement('span');
    chip.className = 'log-set-chip';
    chip.textContent = formatSetText(set, homeLastEntry.unit);
    setsContainer.appendChild(chip);
  });
}

document.getElementById('homeLogAgain').addEventListener('click', function () {
  if (!currentUser || !homeLastEntry) { return; }
  var exerciseName = homeLastEntry.exercise;
  navigateTo('log');
  document.getElementById('exerciseName').value = exerciseName;
});

function buildEntryMiniSummary(entry) {
  var sets = entry.sets || [];
  var kind = (sets[0] && sets[0].kind) ? sets[0].kind : 'strength';
  var setWord = sets.length === 1 ? 'set' : 'sets';

  if (kind === 'bodyweight') {
    var totalReps = sets.reduce(function (sum, s) { return sum + (Number(s.reps) || 0); }, 0);
    return sets.length + ' ' + setWord + ' \u00B7 ' + totalReps + ' reps total';
  }
  if (kind === 'timed' || kind === 'cardio') {
    var totalSecs = sets.reduce(function (sum, s) { return sum + (Number(s.seconds) || 0); }, 0);
    return sets.length + ' ' + setWord + ' \u00B7 ' + formatTotalTime(totalSecs) + ' total';
  }
  var vol = sets.reduce(function (sum, s) {
    return sum + ((Number(s.reps) || 0) * (Number(s.weight) || 0));
  }, 0);
  return sets.length + ' ' + setWord + ' \u00B7 ' + vol.toLocaleString() + ' ' + entry.unit + ' total';
}

function renderTodaySkeleton() {
  var container = document.getElementById('entryListToday');
  var statsRow  = document.getElementById('todayStatsRow');
  if (statsRow) { statsRow.hidden = true; }
  if (!container) { return; }
  container.classList.remove('today-groups-grid');
  container.innerHTML = '';

  for (var i = 0; i < 3; i++) {
    var card = document.createElement('div');
    card.className = 'today-skeleton-card';
    card.setAttribute('aria-hidden', 'true');

    var l1 = document.createElement('div');
    l1.className = 'today-skeleton-line med';
    var l2 = document.createElement('div');
    l2.className = 'today-skeleton-line short';
    var l3 = document.createElement('div');
    l3.className = 'today-skeleton-line full';

    card.appendChild(l1);
    card.appendChild(l2);
    card.appendChild(l3);
    container.appendChild(card);
  }
}

function renderTodayError() {
  var container = document.getElementById('entryListToday');
  var statsRow  = document.getElementById('todayStatsRow');
  if (statsRow) { statsRow.hidden = true; }
  if (!container) { return; }
  container.classList.remove('today-groups-grid');
  container.innerHTML = '';

  var banner = document.createElement('div');
  banner.className = 'today-error-banner';
  banner.setAttribute('role', 'alert');

  var msg = document.createElement('span');
  msg.textContent = 'Could not load your workouts. Please try again.';

  var retryBtn = document.createElement('button');
  retryBtn.type        = 'button';
  retryBtn.className   = 'today-retry-btn';
  retryBtn.textContent = 'Try again';
  retryBtn.addEventListener('click', function () { loadAndRender(); });

  banner.appendChild(msg);
  banner.appendChild(retryBtn);
  container.appendChild(banner);
}

function renderTodayPage(entries) {
  var container = document.getElementById('entryListToday');
  var statsRow  = document.getElementById('todayStatsRow');
  if (!container) { return; }
  container.innerHTML = '';

  // Empty state
  if (!entries || entries.length === 0) {
    container.classList.remove('today-groups-grid');
    if (statsRow) { statsRow.hidden = true; }

    var empty = document.createElement('div');
    empty.className = 'today-empty-state';
    empty.innerHTML =
      '<svg class="today-empty-icon" width="44" height="44" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="3" y="4" width="18" height="18" rx="2" />' +
      '<line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" />' +
      '<line x1="3" y1="10" x2="21" y2="10" /></svg>';

    var emptyTitle = document.createElement('p');
    emptyTitle.className   = 'today-empty-title';
    emptyTitle.textContent = 'Nothing logged today yet';

    var emptySub = document.createElement('p');
    emptySub.className   = 'today-empty-sub';
    emptySub.textContent = 'Log your first set to see your day here';

    var emptyBtn = document.createElement('a');
    emptyBtn.href        = '#log';
    emptyBtn.className   = 'today-cta-btn';
    emptyBtn.textContent = 'Log workout';

    empty.appendChild(emptyTitle);
    empty.appendChild(emptySub);
    empty.appendChild(emptyBtn);
    container.appendChild(empty);
    return;
  }

  // Compute 4 summary stats
  var totalSets = 0;
  var volKg = 0;
  var volLbs = 0;
  var hasStrengthKg = false;
  var hasStrengthLbs = false;
  var totalSeconds = 0;

  entries.forEach(function (entry) {
    var sets = entry.sets || [];
    totalSets += sets.length;

    sets.forEach(function (s) {
      var kind = s.kind || 'strength';
      if (kind === 'strength') {
        var v = (Number(s.reps) || 0) * (Number(s.weight) || 0);
        if (entry.unit === 'lbs') {
          volLbs += v;
          hasStrengthLbs = true;
        } else {
          volKg += v;
          hasStrengthKg = true;
        }
      } else if (kind === 'timed' || kind === 'cardio') {
        totalSeconds += (Number(s.seconds) || 0);
      }
    });
  });

  if (statsRow) {
    statsRow.hidden = false;
    document.getElementById('todayStatExercises').textContent = String(entries.length);
    document.getElementById('todayStatSets').textContent      = String(totalSets);

    var volEl = document.getElementById('todayStatVolume');
    volEl.textContent = '';
    if (hasStrengthKg && hasStrengthLbs) {
      var kgSpan = document.createElement('span');
      kgSpan.textContent = volKg.toLocaleString() + ' kg';
      var lbsSpan = document.createElement('span');
      lbsSpan.className   = 'today-stat-sub';
      lbsSpan.textContent = volLbs.toLocaleString() + ' lbs';
      volEl.appendChild(kgSpan);
      volEl.appendChild(lbsSpan);
    } else if (hasStrengthKg) {
      volEl.textContent = volKg.toLocaleString() + ' kg';
    } else if (hasStrengthLbs) {
      volEl.textContent = volLbs.toLocaleString() + ' lbs';
    } else {
      volEl.textContent = '-';
    }

    document.getElementById('todayStatTime').textContent =
      totalSeconds > 0 ? formatTotalTime(totalSeconds) : '-';
  }

  // Group entries by category in fixed order
  container.classList.add('today-groups-grid');
  var grouped = {};
  entries.forEach(function (entry) {
    var cat = (VALID_CATEGORIES.indexOf(entry.category) !== -1) ? entry.category : 'Other';
    if (!grouped[cat]) { grouped[cat] = []; }
    grouped[cat].push(entry);
  });

  VALID_CATEGORIES.forEach(function (cat) {
    var list = grouped[cat];
    if (!list || list.length === 0) { return; }

    var group = document.createElement('div');
    group.className = 'today-group';

    var heading = document.createElement('div');
    heading.className = 'today-group-heading';

    var pill = document.createElement('span');
    pill.className   = 'log-cat-pill log-cat-' + cat.toLowerCase();
    pill.textContent = cat + ' \u00B7 ' + list.length;
    heading.appendChild(pill);
    group.appendChild(heading);

    list.forEach(function (entry) {
      group.appendChild(buildTodayEntryCard(entry));
    });

    container.appendChild(group);
  });
}

function buildTodayEntryCard(entry, showCategoryPill) {
  var isEditingThis = (editingId === entry.id);
  var card = document.createElement('div');
  card.className = 'today-entry-card' + (isEditingThis ? ' is-editing-entry' : '');

  var top = document.createElement('div');
  top.className = 'today-entry-top';

  var info = document.createElement('div');
  info.className = 'today-entry-info';

  var titleRow = document.createElement('div');
  titleRow.className = 'today-entry-title-row';

  var title = document.createElement('span');
  title.className   = 'today-entry-title';
  title.textContent = entry.exercise;
  titleRow.appendChild(title);

  if (showCategoryPill) {
    var catPill = document.createElement('span');
    catPill.className   = 'log-cat-pill log-cat-' + entry.category.toLowerCase();
    catPill.textContent = entry.category;
    titleRow.appendChild(catPill);
  }

  var typePill = document.createElement('span');
  typePill.className   = 'today-type-pill';
  typePill.textContent = getEntryTypeLabel(entry);
  titleRow.appendChild(typePill);

  if (isEditingThis) {
    var editingPill = document.createElement('span');
    editingPill.className   = 'editing-entry-pill';
    editingPill.textContent = 'Editing';
    titleRow.appendChild(editingPill);
  }

  var meta = document.createElement('div');
  meta.className   = 'today-entry-meta';
  meta.textContent = buildEntryMiniSummary(entry);

  info.appendChild(titleRow);
  info.appendChild(meta);

  var actions = document.createElement('div');
  actions.className = 'today-entry-actions';

  var editBtn = document.createElement('button');
  editBtn.type      = 'button';
  editBtn.className = 'today-icon-btn';
  editBtn.disabled  = isEditingThis;
  editBtn.setAttribute('aria-label', 'Edit ' + entry.exercise);
  editBtn.innerHTML =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M12 20h9" />' +
    '<path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>';
  editBtn.addEventListener('click', function () { startEdit(entry.id); });

  var deleteBtn = document.createElement('button');
  deleteBtn.type      = 'button';
  deleteBtn.className = 'today-icon-btn today-icon-btn-delete';
  deleteBtn.setAttribute('aria-label', 'Delete ' + entry.exercise);

  var trashSvg =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<polyline points="3 6 5 6 21 6" />' +
    '<path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />' +
    '<path d="M10 11v6" /><path d="M14 11v6" /></svg>';
  deleteBtn.innerHTML = trashSvg;

  // In-page delete confirmation: first tap asks to confirm for 3s, second deletes
  var confirmTimer = null;
  var confirming   = false;
  deleteBtn.addEventListener('click', function () {
    if (!confirming) {
      confirming = true;
      deleteBtn.classList.add('is-confirming');
      deleteBtn.textContent = 'Tap again to confirm';
      confirmTimer = setTimeout(function () {
        confirming = false;
        deleteBtn.classList.remove('is-confirming');
        deleteBtn.innerHTML = trashSvg;
      }, 3000);
      return;
    }
    if (confirmTimer) { clearTimeout(confirmTimer); }
    deleteEntry(entry.id);
  });

  actions.appendChild(editBtn);
  actions.appendChild(deleteBtn);

  top.appendChild(info);
  top.appendChild(actions);
  card.appendChild(top);

  var chips = document.createElement('div');
  chips.className = 'today-set-chips';
  (entry.sets || []).forEach(function (s, i) {
    var chip = document.createElement('span');
    chip.className = 'today-set-chip';

    var num = document.createElement('span');
    num.className   = 'today-set-num';
    num.textContent = String(i + 1);

    var val = document.createElement('span');
    val.textContent = formatSetText(s, entry.unit);

    chip.appendChild(num);
    chip.appendChild(val);
    chips.appendChild(chip);
  });
  card.appendChild(chips);

  return card;
}

// Render Today's workouts in #log grouped by category in fixed order
function renderTodayInLog(entries) {
  var container = document.getElementById('todayInLog');
  var summaryEl = document.getElementById('logTodaySummary');
  if (!container) { return; }
  container.innerHTML = '';

  if (!entries || entries.length === 0) {
    if (summaryEl) {
      summaryEl.hidden = true;
      summaryEl.textContent = '';
    }
    var empty = document.createElement('p');
    empty.className   = 'log-empty-state';
    empty.textContent = 'No workouts yet today. Log your first set.';
    container.appendChild(empty);
    return;
  }

  // Update one-line summary: e.g. "3 exercises · 9 sets"
  var totalSets = entries.reduce(function (sum, entry) {
    return sum + (entry.sets ? entry.sets.length : 0);
  }, 0);
  if (summaryEl) {
    var exWord  = entries.length === 1 ? 'exercise' : 'exercises';
    var setWord = totalSets === 1 ? 'set' : 'sets';
    summaryEl.textContent = entries.length + ' ' + exWord + ' \u00B7 ' + totalSets + ' ' + setWord;
    summaryEl.hidden = false;
  }

  // Group entries by category in the fixed display order
  var grouped = {};
  entries.forEach(function (entry) {
    var cat = (VALID_CATEGORIES.indexOf(entry.category) !== -1) ? entry.category : 'Other';
    if (!grouped[cat]) { grouped[cat] = []; }
    grouped[cat].push(entry);
  });

  VALID_CATEGORIES.forEach(function (cat) {
    var list = grouped[cat];
    if (!list || list.length === 0) { return; }

    var group = document.createElement('div');
    group.className = 'log-cat-group';

    // Heading row: colored category pill + count (e.g. "Legs · 2")
    var heading = document.createElement('div');
    heading.className = 'log-cat-group-heading';

    var catPill = document.createElement('span');
    catPill.className   = 'log-cat-pill log-cat-' + cat.toLowerCase();
    catPill.textContent = cat + ' \u00B7 ' + list.length;
    heading.appendChild(catPill);
    group.appendChild(heading);

    // Compact cards (newest first, preserving fetchEntries order)
    list.forEach(function (entry) {
      var isEditingThis = (editingId === entry.id);
      var card = document.createElement('div');
      card.className = 'log-entry-card' + (isEditingThis ? ' is-editing-entry' : '');

      var top = document.createElement('div');
      top.className = 'log-entry-top';

      var info = document.createElement('div');
      info.className = 'log-entry-info';

      var title = document.createElement('div');
      title.className   = 'log-entry-title';
      title.textContent = entry.exercise;

      if (isEditingThis) {
        var editingPill = document.createElement('span');
        editingPill.className   = 'editing-entry-pill';
        editingPill.textContent = 'Editing';
        title.appendChild(editingPill);
      }

      info.appendChild(title);

      var actions = document.createElement('div');
      actions.className = 'log-entry-actions';

      var editBtn = document.createElement('button');
      editBtn.type      = 'button';
      editBtn.className = 'log-icon-btn';
      editBtn.disabled  = isEditingThis;
      editBtn.setAttribute('aria-label', 'Edit ' + entry.exercise);
      editBtn.innerHTML =
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
        'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M12 20h9" />' +
        '<path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>';
      editBtn.addEventListener('click', function () { startEdit(entry.id); });

      var deleteBtn = document.createElement('button');
      deleteBtn.type      = 'button';
      deleteBtn.className = 'log-icon-btn log-icon-btn-delete';
      deleteBtn.setAttribute('aria-label', 'Delete ' + entry.exercise);
      deleteBtn.innerHTML =
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
        'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<polyline points="3 6 5 6 21 6" />' +
        '<path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />' +
        '<path d="M10 11v6" /><path d="M14 11v6" /></svg>';
      deleteBtn.addEventListener('click', function () { deleteEntry(entry.id); });

      actions.appendChild(editBtn);
      actions.appendChild(deleteBtn);

      top.appendChild(info);
      top.appendChild(actions);
      card.appendChild(top);

      var chips = document.createElement('div');
      chips.className = 'log-set-chips';
      entry.sets.forEach(function (s) {
        var chip = document.createElement('span');
        chip.className   = 'log-set-chip';
        chip.textContent = formatSetText(s, entry.unit);
        chips.appendChild(chip);
      });
      card.appendChild(chips);

      group.appendChild(card);
    });

    container.appendChild(group);
  });
}

// Groups entries by date and renders them into containerId.
// showActions controls whether Edit / Delete buttons appear on each card.
function renderList(entries, containerId, showActions) {
  var container = document.getElementById(containerId);
  if (!container) { return; }
  container.innerHTML = '';

  if (!entries || entries.length === 0) {
    container.innerHTML = '<p class="empty-msg">No workouts yet</p>';
    return;
  }

  var groups = {};
  entries.forEach(function (entry) {
    if (!groups[entry.date]) { groups[entry.date] = []; }
    groups[entry.date].push(entry);
  });

  // Dates arrive newest-first from the query; Object.keys preserves insertion order
  Object.keys(groups).forEach(function (date) {
    var group = document.createElement('div');
    group.className = 'date-group';

    var heading       = document.createElement('div');
    heading.className   = 'date-heading';
    heading.textContent = (date === todayISO()) ? 'Today' : date;
    group.appendChild(heading);

    groups[date].forEach(function (entry) {
      group.appendChild(renderEntryCard(entry, showActions));
    });

    container.appendChild(group);
  });
}

// Builds one entry card DOM node.
function renderEntryCard(entry, showActions) {
  var isEditingThis = (editingId === entry.id);
  var card = document.createElement('div');
  card.className = 'entry-card' + (isEditingThis ? ' is-editing-entry' : '');

  var header = document.createElement('div');
  header.className = 'entry-header';

  var info = document.createElement('div');

  var title       = document.createElement('div');
  title.className   = 'entry-title';
  title.textContent = entry.exercise;

  if (isEditingThis) {
    var editingPill = document.createElement('span');
    editingPill.className   = 'editing-entry-pill';
    editingPill.textContent = 'Editing';
    title.appendChild(editingPill);
  }

  var cat       = document.createElement('div');
  cat.className   = 'entry-category';
  cat.textContent = entry.category;

  info.appendChild(title);
  info.appendChild(cat);
  header.appendChild(info);

  if (showActions) {
    var actions = document.createElement('div');
    actions.className = 'entry-actions';

    var editBtn       = document.createElement('button');
    editBtn.type        = 'button';
    editBtn.className   = 'btn-edit';
    editBtn.textContent = 'Edit';
    editBtn.disabled    = isEditingThis;
    editBtn.addEventListener('click', function () { startEdit(entry.id); });

    var deleteBtn       = document.createElement('button');
    deleteBtn.type        = 'button';
    deleteBtn.className   = 'btn-delete';
    deleteBtn.textContent = 'Delete';
    deleteBtn.addEventListener('click', function () { deleteEntry(entry.id); });

    actions.appendChild(editBtn);
    actions.appendChild(deleteBtn);
    header.appendChild(actions);
  }

  card.appendChild(header);

  var setsDiv     = document.createElement('div');
  setsDiv.className = 'entry-sets';
  entry.sets.forEach(function (s, i) {
    var line = document.createElement('div');
    line.textContent = (i + 1) + ': ' + formatSetText(s, entry.unit);
    setsDiv.appendChild(line);
  });

  card.appendChild(setsDiv);
  return card;
}

// -- Edit / Delete --

function startEdit(id) {
  var entry = cachedEntries.find(function (e) { return e.id === id; });
  if (!entry) { return; }

  // Remember the page the user came from (only when entering edit mode fresh)
  if (editingId === null) {
    var current = location.hash.replace('#', '');
    previousPage = (PAGE_IDS.indexOf(current) !== -1) ? current : 'log';
  }

  editingId = id;
  renderLastTimeCard();

  // Determine saved type from first set (defaulting old entries with no kind to strength)
  var savedType = (entry.sets && entry.sets[0] && entry.sets[0].kind) ? entry.sets[0].kind : 'strength';
  typeManuallyChosen = false;
  categoryManuallyChosen = false;
  closeExerciseSuggestions();

  // Populate fields with saved entry values
  document.getElementById('category').value     = entry.category;
  document.getElementById('exerciseName').value = entry.exercise;
  document.getElementById('unit').value         = entry.unit;
  document.getElementById('numSets').value      = entry.sets.length;

  syncCategoryChips();
  setExerciseType(savedType, false);
  syncUnitToggle();
  renderSetRows(entry.sets.length, entry.sets);

  // Switch form card and controls to Edit mode look
  var card = document.getElementById('logFormCard');
  var banner = document.getElementById('logEditBanner');
  var bannerText = document.getElementById('logEditBannerText');
  var titleEl = document.getElementById('logPageTitle');
  var submitBtn = document.getElementById('submitBtn');

  if (card) { card.classList.add('is-editing'); }
  if (banner) { banner.hidden = false; }
  if (bannerText) {
    bannerText.textContent = 'Editing: ' + entry.exercise + ' \u00B7 ' + entry.date;
  }
  if (titleEl) { titleEl.textContent = 'Edit workout'; }

  submitBtn.textContent = 'Update workout';
  submitBtn.classList.add('is-editing');
  document.getElementById('cancelBtn').style.display = 'block';
  hideError();

  // Navigate to #log and highlight the active entry across all lists
  navigateTo('log');
  rerenderAllListsFromCache();

  if (card) {
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  // Focus exercise field on mobile so the change is immediately clear
  if (window.innerWidth < 900) {
    document.getElementById('exerciseName').focus();
  }
}

function cancelEdit(returnToPrevious) {
  var targetPage = previousPage;
  editingId = null;
  previousPage = null;

  document.getElementById('workoutForm').reset();
  document.getElementById('unit').value    = loadUnit();
  document.getElementById('numSets').value = 1;
  typeManuallyChosen = false;
  categoryManuallyChosen = false;
  closeExerciseSuggestions();
  syncCategoryChips();
  setExerciseType('strength', false);
  syncUnitToggle();
  renderSetRows(1, []);
  renderLastTimeCard();

  // Restore Add mode look
  var card = document.getElementById('logFormCard');
  var banner = document.getElementById('logEditBanner');
  var bannerText = document.getElementById('logEditBannerText');
  var titleEl = document.getElementById('logPageTitle');
  var submitBtn = document.getElementById('submitBtn');

  if (card) { card.classList.remove('is-editing'); }
  if (banner) { banner.hidden = true; }
  if (bannerText) { bannerText.textContent = ''; }
  if (titleEl) { titleEl.textContent = 'Log workout'; }

  submitBtn.textContent = 'Save';
  submitBtn.classList.remove('is-editing');
  document.getElementById('cancelBtn').style.display = 'none';
  clearCategoryInvalid();
  hideError();

  rerenderAllListsFromCache();

  // Return to previous page if cancelled explicitly by the user
  if (returnToPrevious && targetPage && targetPage !== 'log') {
    navigateTo(targetPage);
  }
}

async function deleteEntry(id) {
  var ok = await deleteEntryById(id);
  if (!ok) { return; }
  if (editingId === id) { cancelEdit(); }
  await loadAndRender();
}

// -- Validation --

function showError(msg) {
  var el     = document.getElementById('errorMsg');
  var banner = document.getElementById('logErrorBanner');
  el.textContent   = msg;
  el.style.display = 'block';
  if (banner) { banner.hidden = false; }
}

function hideError() {
  var el     = document.getElementById('errorMsg');
  var banner = document.getElementById('logErrorBanner');
  el.textContent   = '';
  el.style.display = 'none';
  if (banner) { banner.hidden = true; }
}

// Allowed workout categories (must match database rules)
const VALID_CATEGORIES = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Cardio', 'Other'];

// Returns an array of { reps, weight } or null if validation fails.
function validateForm() {
  var category = document.getElementById('category').value;
  var exercise = document.getElementById('exerciseName').value.trim();
  var rawSets  = document.getElementById('numSets').value.trim();
  var numSets  = Number(rawSets);

  if (!category || VALID_CATEGORIES.indexOf(category) === -1) {
    showError('Please choose a category.');
    var chipsRow = document.getElementById('logCategoryChips');
    if (chipsRow) {
      // Restart shake animation if already invalid
      chipsRow.classList.remove('is-invalid');
      void chipsRow.offsetWidth;
      chipsRow.classList.add('is-invalid');
      if (window.innerWidth < 900) {
        chipsRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    return null;
  }
  clearCategoryInvalid();
  if (!exercise || exercise.length > 80) {
    showError('Exercise name must be between 1 and 80 characters.');
    return null;
  }
  if (!rawSets || !Number.isInteger(numSets) || numSets < 1 || numSets > 30) {
    showError('Sets must be a whole number from 1 to 30.');
    return null;
  }

  var rows = document.querySelectorAll('.set-row');
  if (rows.length !== numSets) {
    showError('Please fill in reps and weight for every set.');
    return null;
  }

  var sets = [];

  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];

    if (currentSetType === 'strength') {
      var repsRaw   = row.querySelector('.input-reps').value.trim();
      var weightRaw = row.querySelector('.input-weight').value.trim();
      var reps      = Number(repsRaw);
      var weight    = Number(weightRaw);

      if (!repsRaw || !Number.isInteger(reps) || reps < 1 || reps > 999) {
        showError('Set ' + (i + 1) + ': reps must be a whole number from 1 to 999.');
        return null;
      }
      if (!weightRaw || !Number.isFinite(weight) || weight < 0 || weight > 2000) {
        showError('Set ' + (i + 1) + ': weight must be a number from 0 to 2000.');
        return null;
      }
      sets.push({ kind: 'strength', reps: reps, weight: weight });

    } else if (currentSetType === 'bodyweight') {
      var bwRepsRaw = row.querySelector('.input-reps').value.trim();
      var bwReps    = Number(bwRepsRaw);

      if (!bwRepsRaw || !Number.isInteger(bwReps) || bwReps < 1 || bwReps > 999) {
        showError('Set ' + (i + 1) + ': reps must be a whole number from 1 to 999.');
        return null;
      }
      sets.push({ kind: 'bodyweight', reps: bwReps });

    } else if (currentSetType === 'timed' || currentSetType === 'cardio') {
      var minsRaw = row.querySelector('.input-minutes').value.trim();
      var secsRaw = row.querySelector('.input-seconds').value.trim();
      var mins    = minsRaw === '' ? 0 : Number(minsRaw);
      var secs    = secsRaw === '' ? 0 : Number(secsRaw);

      if (!Number.isInteger(mins) || mins < 0 || mins > 600) {
        showError('Set ' + (i + 1) + ': minutes must be a whole number from 0 to 600.');
        return null;
      }
      if (!Number.isInteger(secs) || secs < 0 || secs > 59) {
        showError('Set ' + (i + 1) + ': seconds must be a whole number from 0 to 59.');
        return null;
      }

      var totalSeconds = mins * 60 + secs;
      var maxSeconds   = (currentSetType === 'cardio') ? 86400 : 7200;
      if (totalSeconds < 1 || totalSeconds > maxSeconds) {
        showError('Set ' + (i + 1) + ': total time must be between 1 and ' + maxSeconds + ' seconds.');
        return null;
      }

      if (currentSetType === 'timed') {
        sets.push({ kind: 'timed', seconds: totalSeconds });
      } else {
        var cardioSet = { kind: 'cardio', seconds: totalSeconds };
        var distRaw   = row.querySelector('.input-distance').value.trim();
        if (distRaw !== '') {
          var dist = Number(distRaw);
          if (!Number.isFinite(dist) || dist < 0 || dist > 1000) {
            showError('Set ' + (i + 1) + ': distance must be a number from 0 to 1000.');
            return null;
          }
          cardioSet.distance = dist;
        }
        sets.push(cardioSet);
      }
    }
  }

  return sets;
}

// -- Form submission --

document.getElementById('workoutForm').addEventListener('submit', async function (event) {
  event.preventDefault();
  hideError();

  var sets = validateForm();
  if (!sets) { return; }

  var unit = document.getElementById('unit').value;
  saveUnit(unit);

  var btn         = document.getElementById('submitBtn');
  btn.disabled    = true;
  btn.textContent = 'Saving…';

  if (editingId !== null) {
    var returnPage = previousPage;
    var ok = await updateEntry(editingId, {
      category: document.getElementById('category').value,
      exercise: getExerciseNameForSave(),
      unit:     unit,
      sets:     sets
    });

    btn.disabled    = false;
    btn.textContent = 'Update workout';

    if (!ok) { return; }
    cancelEdit(false);
    await loadAndRender();

    if (returnPage && returnPage !== 'log') {
      navigateTo(returnPage);
      showConfirmNotice('Workout updated', false);
    } else {
      showSavedNotice('Workout updated');
    }
    return;
  } else {
    var saved = await insertEntry({
      date:     todayISO(),
      category: document.getElementById('category').value,
      exercise: getExerciseNameForSave(),
      unit:     unit,
      sets:     sets
    });

    btn.disabled    = false;
    btn.textContent = 'Save';

    if (!saved) { return; }

    document.getElementById('workoutForm').reset();
    document.getElementById('unit').value    = unit;
    document.getElementById('numSets').value = 1;
    typeManuallyChosen = false;
    categoryManuallyChosen = false;
    closeExerciseSuggestions();
    syncCategoryChips();
    setExerciseType('strength', false);
    syncUnitToggle();
    renderSetRows(1, []);
    showSavedNotice('Saved');
  }

  await loadAndRender();
});

// Cancel button returns to previousPage without a success message
document.getElementById('cancelBtn').addEventListener('click', function () {
  cancelEdit(true);
});

// Escape key cancels edit mode when no popup/modal/menu is open
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape' || editingId === null) { return; }

  var authModal = document.getElementById('authModal');
  var exModal   = document.getElementById('ex-modal');
  var menu      = document.getElementById('mobileMenu');

  if ((authModal && !authModal.hidden) ||
      (exModal && !exModal.hidden) ||
      (menu && !menu.hidden)) {
    return;
  }

  cancelEdit(true);
});

// Regenerate set rows when the sets count changes (clamped to 1..30)
document.getElementById('numSets').addEventListener('input', function () {
  var raw = this.value.trim();
  if (!raw) { return; }

  var count = Number(raw);
  if (!Number.isFinite(count) || !Number.isInteger(count)) { return; }

  if (count < 1 || count > 30) {
    showError('Sets must be a whole number from 1 to 30.');
    return;
  }

  hideError();
  var preserved = collectSetValues();
  renderSetRows(count, preserved);
});

// Remember unit choice immediately when changed and keep toggle synced
document.getElementById('unit').addEventListener('change', function () {
  saveUnit(this.value);
  syncUnitToggle();
});
