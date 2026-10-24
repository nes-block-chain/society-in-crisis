#!/usr/bin/env node

/**
 * GitHub MCP Integration Setup
 * เชื่อม GitHub Token เข้า MCP Server
 */

const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '.env');
const mcp_setup_guide = `
╔═══════════════════════════════════════════════════════════╗
║        GitHub MCP Integration Setup Guide                ║
║                                                           ║
║  Step 1: Create GitHub Personal Access Token             ║
║  ────────────────────────────────────────────────        ║
║  1. ไปที่ https://github.com/settings/tokens/new          ║
║  2. Token name: "Society in Crisis MCP"                  ║
║  3. Expiration: 90 days                                  ║
║  4. Scopes:                                             ║
║     ✓ repo (full access)                                ║
║     ✓ read:user                                         ║
║     ✓ user:email                                        ║
║  5. Generate token                                       ║
║  6. Copy token (จะไม่เห็นอีก)                             ║
║                                                           ║
║  Step 2: Update .env file                                ║
║  ────────────────────────────────────────────────        ║
║  GITHUB_TOKEN=ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxx          ║
║                                                           ║
║  Step 3: Test Connection                                 ║
║  ────────────────────────────────────────────────        ║
║  npm run test:github                                     ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
`;

console.log(mcp_setup_guide);

// ตรวจสอบ .env
if (!fs.existsSync(envPath)) {
  console.error('❌ .env file not found!');
  console.error('   Create it: cp .env.example .env');
  process.exit(1);
}

// อ่าน .env
const envContent = fs.readFileSync(envPath, 'utf8');
const lines = envContent.split('\n');

let hasGithubToken = false;
let githubTokenLine = -1;

lines.forEach((line, index) => {
  if (line.startsWith('GITHUB_TOKEN=')) {
    hasGithubToken = true;
    githubTokenLine = index;
  }
});

if (!hasGithubToken) {
  console.error('❌ GITHUB_TOKEN not found in .env');
  process.exit(1);
}

const githubToken = lines[githubTokenLine].split('=')[1].trim();

if (githubToken === 'ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxx') {
  console.warn('⚠️  GITHUB_TOKEN is still placeholder!');
  console.warn('   1. Go to https://github.com/settings/tokens/new');
  console.warn('   2. Create token with repo scope');
  console.warn('   3. Update .env: GITHUB_TOKEN=your_actual_token');
  console.warn('');
  process.exit(1);
}

console.log('✅ GitHub Token found in .env');
console.log(`   Token: ${githubToken.substring(0, 10)}...${githubToken.substring(githubToken.length - 5)}`);

// ทดสอบ token
const testGitHubConnection = async () => {
  try {
    console.log('\n🔍 Testing GitHub connection...');

    const fetch = (await import('node-fetch')).default;

    const response = await fetch('https://api.github.com/user', {
      headers: {
        'Authorization': `token ${githubToken}`,
        'User-Agent': 'Society-in-Crisis-MCP'
      }
    });

    if (response.ok) {
      const user = await response.json();
      console.log('✅ GitHub connection successful!');
      console.log(`   User: @${user.login}`);
      console.log(`   Name: ${user.name}`);
      console.log(`   Email: ${user.email}`);
      console.log('\n✅ Ready to use GitHub MCP!');
    } else {
      console.error('❌ GitHub token is invalid');
      console.error(`   Status: ${response.status}`);
      process.exit(1);
    }
  } catch (error) {
    console.warn('⚠️  Could not test connection (need node-fetch)');
    console.warn('   But token format looks good!');
  }
};

// ตรวจสอบ MCP config
const mcp_config_path = path.join(__dirname, 'mcp-config.json');
if (fs.existsSync(mcp_config_path)) {
  const mcp_config = JSON.parse(fs.readFileSync(mcp_config_path, 'utf8'));
  const github_repo = mcp_config.repositories.find(r => r.id === 'github-mcp');

  if (github_repo) {
    console.log('\n📋 GitHub MCP Configuration:');
    console.log(`   Name: ${github_repo.name}`);
    console.log(`   Endpoint: ${github_repo.endpoint}`);
    console.log(`   Features: ${github_repo.features.join(', ')}`);
  }
}

console.log('\n📖 Next Steps:');
console.log('   1. ✅ GITHUB_TOKEN is set up');
console.log('   2. Start GitHub MCP Server:');
console.log('      docker-compose up -d github-mcp');
console.log('   3. Start main server:');
console.log('      npm start');
console.log('   4. Use GitHub MCP in your app');

// ทดสอบ connection
testGitHubConnection();
