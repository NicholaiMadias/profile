export function arcadeFlags(env = process.env) {
  const on = (name) => env[name] === '1' || env[name] === 'true';
  return {
    chat: on('ARCADE_FEATURE_CHAT'),
    blog: on('ARCADE_FEATURE_BLOG'),
    clans: on('ARCADE_FEATURE_CLANS'),
    multiplayer: on('ARCADE_FEATURE_MULTIPLAYER'),
  };
}
