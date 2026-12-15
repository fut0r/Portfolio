(function ($) {
  'use strict';

  var $list = $('#projects-grid');
  var lang = document.documentElement.lang;
  var arabic = lang === 'ar';
  var cacheKey = 'fut0r:repos:pushed';
  var halfHour = 30 * 60 * 1000;

  var messages = arabic ? {
    loading: 'جارٍ تحميل المستودعات...',
    empty: 'لا يوجد شيء عام هنا بعد.',
    error: 'تعذّر تحميل مشاريعي من GitHub الآن، لكنها كلها موجودة على حسابي.',
    source: 'Portfolio — مصدر هذا الموقع',
    description: 'لا يوجد وصف بعد.',
    other: 'أخرى',
    updated: 'آخر تحديث'
  } : {
    loading: 'Loading repositories...',
    empty: 'Nothing public here yet.',
    error: "Couldn't load my projects from GitHub right now. They're all on my profile though.",
    source: 'Portfolio — source for this site',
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

  function projectLink(repo) {
    var name = repo.name;
    var stars = repo.stargazers_count;
    var updated = updatedAt(repo.pushed_at || repo.updated_at);
    var $link = $('<a class="list-group-item" target="_blank" rel="noopener noreferrer">');
    var $title = $('<h3 class="list-group-item-heading">');
    var $description = $('<p class="list-group-item-text" dir="auto">');
    var $meta = $('<div class="project-meta text-muted">');

    $link.attr('href', 'https://github.com/fut0r/' + encodeURIComponent(name));
    $link.attr('aria-label', arabic ? 'افتح ' + name + ' على GitHub' : 'Open ' + name + ' on GitHub');
    $title.append($('<bdi>').text(name));
    $description.text(repo.description || messages.description);
    $meta.append($('<span class="label label-default">').text(repo.language || messages.other));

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

    return $link.append($title, $description, $meta);
  }

  function showProjects(repos) {
    if (!repos.length) {
      $list.find('p').text(messages.empty);
      return;
    }

    $list.empty();
    $.each(repos, function (_, repo) {
      $list.append(projectLink(repo));
    });
  }

  function showError() {
    $list.find('p').text(messages.error);
    $('<a class="list-group-item source-link" href="https://github.com/fut0r/Portfolio">')
      .text(messages.source + ' ')
      .append('<span class="glyphicon glyphicon-new-window" aria-hidden="true"></span>')
      .appendTo($list);
  }

  function cachedProjects() {
    try {
      var cache = JSON.parse(sessionStorage.getItem(cacheKey));
      if (cache && Date.now() - cache.savedAt < halfHour && Array.isArray(cache.repos)) {
        return cache.repos;
      }
    } catch (error) {
      // A blocked or unreadable cache just means another request.
    }
    return null;
  }

  var cached = cachedProjects();
  if (cached) {
    showProjects(cached);
    return;
  }

  $list.find('p').text(messages.loading);
  $.ajax({
    url: 'https://api.github.com/users/fut0r/repos',
    data: { per_page: 100, sort: 'pushed', direction: 'desc' },
    dataType: 'json',
    timeout: 7000
  }).done(function (repos) {
    if (!Array.isArray(repos)) {
      showError();
      return;
    }

    var recent = $.grep(repos, function (repo) {
      return !repo.fork && !repo.archived && repo.name !== 'fut0r';
    }).slice(0, 5);

    showProjects(recent);
    try {
      sessionStorage.setItem(cacheKey, JSON.stringify({ savedAt: Date.now(), repos: recent }));
    } catch (error) {
      // Storage is optional.
    }
  }).fail(showError);
}(jQuery));
