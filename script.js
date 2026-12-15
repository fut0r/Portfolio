(function ($) {
  'use strict';

  var $nav = $('#navigation');
  var $toggle = $('.navbar-toggle');
  var $languages = $('.tools .dropdown');

  $('[data-year]').text(new Date().getFullYear());

  function closeMenu() {
    if ($toggle.attr('aria-expanded') !== 'true') return;

    // Bootstrap ignores hide requests while the menu is sliding open.
    if ($nav.hasClass('collapsing')) {
      $nav.one('shown.bs.collapse', closeMenu);
    } else {
      $nav.collapse('hide');
    }
  }

  $nav.on('click', 'a:not(.dropdown-toggle)', closeMenu);
  $languages.on('show.bs.dropdown', closeMenu);
  $languages.on('shown.bs.dropdown', function () {
    $(this).find('.active a').trigger('focus');
  });
  $(document).on('focusin', function (event) {
    $('.navbar .dropdown.open').each(function () {
      if (!$.contains(this, event.target)) {
        $(this).children('.dropdown-toggle').dropdown('toggle');
      }
    });
  });

  $('.navbar').on('keydown', function (event) {
    if (event.which !== 27 || $toggle.attr('aria-expanded') !== 'true') return;
    if ($nav.find('.dropdown.open').length) return; // Let Bootstrap close the dropdown first.
    event.stopPropagation();
    closeMenu();
    $toggle.trigger('focus');
  });

  var $name = $('.typed-name');
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!$name.length || (reducedMotion && reducedMotion.matches)) return;

  var name = $name.text();
  var letters = 0;

  function typeLetter() {
    letters++;
    if (letters === name.length || (reducedMotion && reducedMotion.matches)) {
      $name.text(name).removeClass('typing');
      return;
    }

    $name.text(name.slice(0, letters));
    window.setTimeout(typeLetter, 1080 / name.length);
  }

  $name.addClass('typing');
  typeLetter();
}(jQuery));
