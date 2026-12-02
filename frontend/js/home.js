// Shared by dashboard.html and medicines.html: greeting + logout.
// NOTE: adjust the storage keys below to match how your api.js/auth.js stores the login.
(function () {
  var hello = document.getElementById('hello');
  var logout = document.getElementById('logout');
  var user = null;
  try { user = JSON.parse(localStorage.getItem('user') || 'null'); } catch (e) {}
  if (hello && user && user.name) hello.textContent = 'Hi, ' + user.name;
  if (logout) logout.onclick = function () {
    localStorage.clear(); sessionStorage.clear();
    location.href = 'index.html';
  };
})();
