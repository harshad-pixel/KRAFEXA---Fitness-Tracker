// =============================================================
// -- Supabase setup --
// =============================================================

const SUPABASE_URL = 'https://ntxqwojhsaxubquhdfzi.supabase.co';
const SUPABASE_KEY = 'sb_publishable_hc960vuEjjelT7Dpef4YIw_UeCeP1QM';

// supabase-js v2 UMD build exposes the factory on window.supabase.
// We name our client supabaseClient to avoid colliding with that global.
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// =============================================================
// -- Page & auth state --
// =============================================================

// Pages that require a logged-in session
var PROTECTED_PAGES = ['log', 'today', 'history'];

// Pages that are always public
var PUBLIC_PAGES = ['home', 'exercises', 'progress', 'settings', 'help'];

// All page keys known to the router
var PAGE_IDS = PUBLIC_PAGES.concat(PROTECTED_PAGES);

// The last public page the user was on — used when closing the auth popup
// without logging in, so we can send them back somewhere sensible.
var lastPublicPage = 'exercises';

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

// In-memory cache of entries — updated after every successful Supabase call
// so startEdit() can look up an entry without an extra network round-trip.
var cachedEntries = [];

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

  // Fall back to a safe default for unknown or empty hashes
  if (PAGE_IDS.indexOf(page) === -1) {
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

// Log out
document.getElementById('logoutBtn').addEventListener('click', async function () {
  await supabaseClient.auth.signOut();
  // onAuthStateChange fires → handleAuthChange(null) clears everything
});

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

// Open the auth popup. destinationPage is the protected page they asked
// for, or null if they just clicked "Log in" from a public page.
function openAuthModal(destinationPage) {
  authDestinationPage = destinationPage;

  // Reset to login mode and clear fields / messages each time
  setAuthMode('login');
  document.getElementById('authEmail').value    = '';
  document.getElementById('authPassword').value = '';
  hideAuthMsg();

  // Show the popup, lock page scroll, focus the email field
  document.getElementById('authModal').removeAttribute('hidden');
  document.body.style.overflow = 'hidden';
  document.getElementById('authEmail').focus();
}

// Close the popup and restore scroll.
// If the user cancelled (no login), navigate back to the last public page.
function closeAuthModal(cancelled) {
  // Do not allow closing the popup while setting a new password via recovery link
  if (cancelled && authMode === 'recovery') {
    return;
  }

  document.getElementById('authModal').setAttribute('hidden', '');
  document.body.style.overflow = '';

  if (cancelled) {
    // Send them back to wherever they were before trying a protected page
    navigateTo(lastPublicPage);
  }
}

// Switch the popup between 'login', 'signup', 'reset', and 'recovery' views.
function setAuthMode(mode) {
  authMode = mode;

  var titleEl        = document.getElementById('authModalTitle');
  var taglineEl      = document.getElementById('authTagline');
  var closeBtn       = document.getElementById('authModalClose');
  var toggleGroup    = document.getElementById('authToggle');
  var loginToggle    = document.getElementById('authModeLogin');
  var signupToggle   = document.getElementById('authModeSignup');
  var emailGroup     = document.getElementById('authEmailGroup');
  var passwordGroup  = document.getElementById('authPasswordGroup');
  var forgotLink     = document.getElementById('authForgotLink');
  var newPwGroup     = document.getElementById('authNewPasswordGroup');
  var confirmPwGroup = document.getElementById('authConfirmPasswordGroup');
  var backLink       = document.getElementById('authBackToLogin');
  var submitBtn      = document.getElementById('authSubmitBtn');

  var isLogin    = (mode === 'login');
  var isSignup   = (mode === 'signup');
  var isReset    = (mode === 'reset');
  var isRecovery = (mode === 'recovery');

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
    submitBtn.disabled    = false;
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
}

// Mode toggle buttons
document.getElementById('authModeLogin').addEventListener('click', function () {
  setAuthMode('login');
});
document.getElementById('authModeSignup').addEventListener('click', function () {
  setAuthMode('signup');
});

// Forgot password & Back to log in links
document.getElementById('authForgotLink').addEventListener('click', function () {
  setAuthMode('reset');
  document.getElementById('authEmail').focus();
});
document.getElementById('authBackToLogin').addEventListener('click', function () {
  setAuthMode('login');
  document.getElementById('authEmail').focus();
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
  var email    = document.getElementById('authEmail').value.trim();
  var password = document.getElementById('authPassword').value;

  if (!email || !password) {
    showAuthMsg('Please enter your email and password.', true);
    return;
  }

  // Loading state
  this.disabled    = true;
  this.textContent = 'Please wait…';

  var result;

  if (authMode === 'login') {
    result = await supabaseClient.auth.signInWithPassword({ email: email, password: password });
  } else {
    result = await supabaseClient.auth.signUp({
      email: email,
      password: password,
      options: {
        emailRedirectTo: window.location.origin + window.location.pathname
      }
    });
  }

  // Restore button text to match current mode (in case of error)
  this.disabled    = false;
  this.textContent = (authMode === 'login') ? 'Log in' : 'Sign up';

  if (result.error) {
    showAuthMsg(friendlyAuthError(result.error.message), true);
    return;
  }

  // Sign-up with email confirmation pending — no session yet
  if (authMode === 'signup' && !result.data.session) {
    showAuthMsg('Check your email to confirm your account.', false);
    return;
  }

  // Success — onAuthStateChange fires → handleAuthChange() takes over
  // (closes the popup and navigates to the destination)
});

// =============================================================
// -- Auth state handling --
// =============================================================

// Called whenever the session changes (login, logout, page reload).
// This is the single place that reacts to auth state.
function handleAuthChange(user) {
  currentUser = user;
  updateTopBar(user);

  if (user) {
    // User just logged in (or already had a session on page load)
    closeAuthModal(false); // close without redirecting to lastPublicPage

    // Navigate to the page they were trying to reach, or the default
    var dest = authDestinationPage || (location.hash.replace('#', '') || 'log');
    authDestinationPage = null; // clear so it isn't reused
    navigateTo(dest);

    // Load their workout data
    loadAndRender();
  } else {
    // User logged out or has no session
    // Clear in-memory cache, form state, and displayed email
    cachedEntries = [];
    document.getElementById('userEmail').textContent = '';
    cancelEdit();

    // Clear workout data from all list containers
    historySearchQuery    = '';
    historyCategoryFilter = 'All';
    historyVisibleDays    = 10;
    document.getElementById('entryList').innerHTML      = '';
    document.getElementById('entryListToday').innerHTML = '';
    document.getElementById('todayInLog').innerHTML     = '';

    // Navigate to exercises (public) if currently on a protected page
    var current = location.hash.replace('#', '');
    if (PROTECTED_PAGES.indexOf(current) !== -1) {
      navigateTo('exercises');
    }
  }
}

// Supabase listener — fires on every auth event and once on page load
supabaseClient.auth.onAuthStateChange(function (event, session) {
  var hash = location.hash.replace('#', '');

  if (event === 'PASSWORD_RECOVERY') {
    isRecoveryMode = true;
    pendingEmailConfirm = false;
    currentUser = session ? session.user : null;
    updateTopBar(currentUser);

    setAuthMode('recovery');
    document.getElementById('authNewPassword').value     = '';
    document.getElementById('authConfirmPassword').value = '';
    document.getElementById('authModal').removeAttribute('hidden');
    document.body.style.overflow = 'hidden';
    document.getElementById('authNewPassword').focus();
    return;
  }

  if (isRecoveryMode) {
    // Keep the recovery popup open until the user finishes saving the new password
    return;
  }

  if (event === 'SIGNED_IN' && session &&
      (pendingEmailConfirm || (hash.indexOf('access_token=') === 0 && hash.indexOf('type=recovery') === -1))) {
    pendingEmailConfirm = false;
    history.replaceState(null, '', window.location.pathname + window.location.search + '#log');
    authDestinationPage = 'log';
    handleAuthChange(session.user);
    showConfirmNotice('Email confirmed. You are logged in.', false);
    return;
  }

  handleAuthChange(session ? session.user : null);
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
    // No hash: always open Exercises
    navigateTo('exercises');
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
}

// Wire category chips → hidden #category select
document.querySelectorAll('#logCategoryChips .log-chip').forEach(function (chip) {
  chip.addEventListener('click', function () {
    var sel = document.getElementById('category');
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

document.getElementById('exerciseName').addEventListener('input', applySmartDefaultType);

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
  renderTodaySkeleton();
  renderHistorySkeleton();

  var entries = await fetchEntries();
  if (entries === null) {
    renderTodayError();
    renderHistoryError();
    return;
  }
  cachedEntries = entries;

  renderHistoryPage(entries);

  var todayEntries = entries.filter(function (e) { return e.date === todayISO(); });
  renderTodayPage(todayEntries);
  renderTodayInLog(todayEntries);
}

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

  // Determine saved type from first set (defaulting old entries with no kind to strength)
  var savedType = (entry.sets && entry.sets[0] && entry.sets[0].kind) ? entry.sets[0].kind : 'strength';
  typeManuallyChosen = true;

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
  syncCategoryChips();
  setExerciseType('strength', false);
  syncUnitToggle();
  renderSetRows(1, []);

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
      exercise: document.getElementById('exerciseName').value.trim(),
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
      exercise: document.getElementById('exerciseName').value.trim(),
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
