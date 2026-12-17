// Read once per page. No quality settings or persistent preferences.
const params = new URLSearchParams(location.search);
export const enabled = key => params.get('v2') === '1' && params.get(key) !== '0';
