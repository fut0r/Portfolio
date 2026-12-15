// Keep the files served by GitHub Pages in sync with npm.
var fs = require('fs');
var path = require('path');

function copy(source, target) {
  var destination = path.join('assets', target);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(path.join('node_modules', source), destination);
}

copy('bootstrap/LICENSE', 'bootstrap/LICENSE');
copy('bootstrap/dist/css/bootstrap.min.css', 'bootstrap/css/bootstrap.min.css');
copy('bootstrap/dist/css/bootstrap.min.css.map', 'bootstrap/css/bootstrap.min.css.map');
copy('bootstrap/dist/js/bootstrap.min.js', 'bootstrap/js/bootstrap.min.js');

fs.readdirSync('node_modules/bootstrap/dist/fonts').forEach(function (file) {
  copy('bootstrap/dist/fonts/' + file, 'bootstrap/fonts/' + file);
});

copy('jquery/LICENSE.txt', 'jquery/LICENSE.txt');
copy('jquery/dist/jquery.min.js', 'jquery/jquery.min.js');
copy('jquery/dist/jquery.min.map', 'jquery/jquery.min.map');
