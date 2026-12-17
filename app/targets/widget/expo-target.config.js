/** @type {import('@bacons/apple-targets').Config} */
module.exports = (config) => ({
  type: 'widget',
  name: 'MorselWidgets',
  displayName: 'Morsel',
  icon: '../../assets/images/icon.png',
  deploymentTarget: '17.0',
  colors: { $accent: '#FF6B4A' },
  // Same App Group as the app (set in app.json ios.entitlements) so the widget can read what JS wrote.
  entitlements: { 'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'] },
});
