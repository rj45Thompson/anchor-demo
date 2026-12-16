// Camera controls are the next step of this build. Until they land, the button says so.
export function install(api) {
  api.$('cam-go').disabled = true;
  api.$('cam-err').textContent = 'The camera controls are being wired up today. Check back in a little while.';
}
