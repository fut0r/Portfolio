(function () {
  'use strict';

  var root = document.documentElement;
  var system = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
  var colors = document.querySelectorAll('meta[name="theme-color"]');
  var preference;
  var button;

  root.className = 'js';

  try {
    preference = localStorage.getItem('theme');
  } catch (error) {
    // Private browsing can block storage.
  }

  function updateButton() {
    var dark = root.getAttribute('data-theme') === 'dark';
    var label = dark ? 'Switch to light theme' : 'Switch to dark theme';

    if (root.lang === 'ar') {
      label = dark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن';
    }

    button.title = label;
    button.setAttribute('aria-label', label);
  }

  function applyTheme() {
    var dark = preference === 'dark' || (!preference && system && system.matches);
    root.setAttribute('data-theme', dark ? 'dark' : 'light');

    for (var i = 0; i < colors.length; i++) {
      colors[i].content = dark ? '#1d1f21' : '#ffffff';
    }
    if (button) updateButton();
  }

  // Set the colors before the browser paints the first page.
  applyTheme();
  if (system && system.addListener) system.addListener(applyTheme);

  document.addEventListener('DOMContentLoaded', function () {
    button = document.getElementById('theme-toggle');
    if (!button) return;

    updateButton();
    button.addEventListener('click', function () {
      preference = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme();
      try {
        localStorage.setItem('theme', preference);
      } catch (error) {
        // The selected theme still applies until navigation.
      }
    });
  });
}());
