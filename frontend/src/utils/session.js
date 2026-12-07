const load = (key) => localStorage.getItem(key) || sessionStorage.getItem(key) || '';
const loadUser = () => {
  if (!load('token')) return null;
  try {
    return JSON.parse(load('user')) || null;
  } catch {
    return null;
  }
};
const getInitialPage = () =>
  location.hash.slice(1) || (location.pathname.includes('/login') ? 'login' : 'home');

export { load, loadUser, getInitialPage };
