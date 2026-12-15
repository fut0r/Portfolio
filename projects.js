(function ($) {
  'use strict';

  var $list = $('#projects-grid');
  var lang = document.documentElement.lang;
  var arabic = lang === 'ar';
  var halfHour = 30 * 60 * 1000;

  // Keep the pins in profile order, even when GitHub is unavailable.
  var pinned = [
    {
      full_name: 'fut0r/Portfolio',
      description: "My website",
      language: 'HTML',
      stargazers_count: 1,
      pushed_at: '2026-12-15T18:02:46Z'
    },
    {
      full_name: 'fut0r/Arabdev',
      description: "ArabDev is where developers publish technical posts, follow each other's work and discuss code — in Arabic and English.",
      language: 'HTML',
      stargazers_count: 1,
      pushed_at: '2026-12-14T00:40:30Z'
    },
    {
      full_name: 'fut0r/al-muslim',
      description: "Al-Muslim is a small, fast Islamic companion app. Prayer times are calculated on your device, the full Quran ships with the app, and nothing about you is sent anywhere. There are no accounts, no ads and no analytics.",
      language: 'TypeScript',
      stargazers_count: 2,
      pushed_at: '2026-11-22T23:13:47Z'
    },
    {
      full_name: 'Masrofii/Commandor_dev_pack',
      description: "Commandor Mail — Self-Hosted Temporary Email & Alias Platform with Web Dashboard and Telegram Bot",
      language: 'JavaScript',
      stargazers_count: 2,
      pushed_at: '2026-10-27T21:36:45Z'
    }
  ];

  var messages = arabic ? {
    description: 'لا يوجد وصف بعد.',
    other: 'أخرى',
    updated: 'آخر تحديث'
  } : {
    description: 'No description yet.',
    other: 'Other',
    updated: 'Updated'
  };

  var relativeTime = window.Intl && Intl.RelativeTimeFormat
    ? new Intl.RelativeTimeFormat(lang, { numeric: 'auto' })
    : null;

  function updatedAt(iso) {
    var date = new Date(iso);
    if (isNaN(date.getTime())) return '';
    if (!relativeTime) return date.toLocaleDateString(lang);

    var seconds = (date.getTime() - Date.now()) / 1000;
    var units = [
      ['year', 31536000], ['month', 2592000], ['week', 604800],
      ['day', 86400], ['hour', 3600], ['minute', 60]
    ];

    for (var i = 0; i < units.length; i++) {
      var size = units[i][1];
      if (Math.abs(seconds) >= size) {
        return relativeTime.format(Math.round(seconds / size), units[i][0]);
      }
    }
    return relativeTime.format(0, 'minute');
  }

  function showProject($link, repo) {
    var parts = repo.full_name.split('/');
    var stars = repo.stargazers_count;
    var updated = updatedAt(repo.pushed_at || repo.updated_at);
    var $title = $('<h3 class="list-group-item-heading">');
    var $name = $('<bdi>').appendTo($title);
    var $description = $('<p class="list-group-item-text" dir="auto">');
    var $meta = $('<div class="project-meta text-muted">');

    if (parts[0] !== 'fut0r') $name.text(parts[0] + '/').append('<wbr>');
    $name.append(document.createTextNode(parts[1]));
    $description.text(repo.description || messages.description);
    $meta.append($('<span class="label label-default" dir="auto">').text(repo.language || messages.other));

    if (stars) {
      var label = stars + (arabic ? ' نجمة' : stars === 1 ? ' star' : ' stars');
      $('<span class="project-stars text-muted">')
        .attr('title', label)
        .append('<span class="glyphicon glyphicon-star" aria-hidden="true"></span> ')
        .append($('<span class="sr-only">').text(label))
        .append($('<span aria-hidden="true">').text(stars))
        .appendTo($title);
    }

    if (updated) {
      $('<time>')
        .attr('datetime', repo.pushed_at || repo.updated_at)
        .attr('title', messages.updated)
        .append('<span class="glyphicon glyphicon-time" aria-hidden="true"></span> ')
        .append($('<span class="sr-only">').text(messages.updated))
        .append(document.createTextNode(' ' + updated))
        .appendTo($meta);
    }

    $link.empty().append($title, $description, $meta);
  }

  function cachedProject(key, name) {
    try {
      var cache = JSON.parse(sessionStorage.getItem(key));
      if (cache && cache.repo && cache.repo.full_name === name && Date.now() - cache.savedAt < halfHour) {
        return cache.repo;
      }
    } catch (error) {
      // A blocked or unreadable cache just means another request.
    }
    return null;
  }

  $list.empty();
  $.each(pinned, function (_, pin) {
    var key = 'fut0r:pin:' + pin.full_name;
    var cached = cachedProject(key, pin.full_name);
    var $link = $('<a class="list-group-item" target="_blank" rel="noopener noreferrer">')
      .attr('href', 'https://github.com/' + pin.full_name)
      .appendTo($list);

    showProject($link, cached || pin);
    if (cached) return;

    $.ajax({
      url: 'https://api.github.com/repos/' + pin.full_name,
      dataType: 'json',
      timeout: 7000
    }).done(function (repo) {
      if (!repo || repo.full_name !== pin.full_name) return;
      showProject($link, repo);
      try {
        sessionStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), repo: repo }));
      } catch (error) {
        // Storage is optional.
      }
    });
  });
}(jQuery));
