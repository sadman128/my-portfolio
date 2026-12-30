const fs = require('fs');
const path = require('path');

const configDir = path.join(__dirname, 'js');
if (!fs.existsSync(configDir)) {
  fs.mkdirSync(configDir, { recursive: true });
}

// Public-only client config — secrets (DISCORD_WEBHOOK_URL) live ONLY in Vercel env for api/contact.js
const content = `// Generated automatically during build (public values only)
const CONFIG = {
  GITHUB_USERNAME:   '${process.env.GITHUB_USERNAME || 'sadman128'}',
  DISCORD_USER_ID:   '${process.env.DISCORD_USER_ID || '634826720293290004'}',
  LEETCODE_USERNAME: '${process.env.LEETCODE_USERNAME || 'sadman_hossain_sajid'}'
};
`;

if (process.env.VERCEL || !fs.existsSync(path.join(configDir, 'config.js'))) {
  fs.writeFileSync(path.join(configDir, 'config.js'), content, 'utf8');
  console.log('Generated js/config.js (public values only)');
} else {
  console.log('Local js/config.js exists, leaving unchanged.');
}
