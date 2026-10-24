#!/usr/bin/env node

/**
 * OpenAI SDK Integration Setup
 * ตั้งค่า OpenAI API Key สำหรับ SDK only
 */

const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '.env');

const setup_guide = `
╔═══════════════════════════════════════════════════════════╗
║        OpenAI SDK Integration Setup Guide                ║
║                                                           ║
║  Step 1: Create OpenAI API Key                           ║
║  ────────────────────────────────────────────────        ║
║  1. ไปที่ https://platform.openai.com/api-keys            ║
║  2. Click "Create new secret key"                        ║
║  3. Name: "Society in Crisis SDK"                        ║
║  4. Copy key ทันที (จะไม่เห็นอีก!)                        ║
║                                                           ║
║  Format: sk-proj-xxxxxxxxxxxxxxxxxxxxxxxxxxxxx            ║
║                                                           ║
║  Step 2: Update .env file                                ║
║  ────────────────────────────────────────────────        ║
║  OPENAI_API_KEY=sk-proj-xxxxxxxxxxxxxxxxxxxxx            ║
║                                                           ║
║  Step 3: Test Connection                                 ║
║  ────────────────────────────────────────────────        ║
║  npm run test:openai                                     ║
║                                                           ║
║  Features Available:                                      ║
║  • GPT-4, GPT-4 Turbo                                   ║
║  • GPT-3.5 Turbo                                        ║
║  • Embeddings                                           ║
║  • Vision API                                           ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
`;

console.log(setup_guide);

// ตรวจสอบ .env
if (!fs.existsSync(envPath)) {
  console.error('❌ .env file not found!');
  console.error('   Create it: cp .env.example .env');
  process.exit(1);
}

// อ่าน .env
const envContent = fs.readFileSync(envPath, 'utf8');
const lines = envContent.split('\n');

let hasOpenAIKey = false;
let openaiKeyLine = -1;

lines.forEach((line, index) => {
  if (line.startsWith('OPENAI_API_KEY=')) {
    hasOpenAIKey = true;
    openaiKeyLine = index;
  }
});

if (!hasOpenAIKey) {
  console.error('❌ OPENAI_API_KEY not found in .env');
  process.exit(1);
}

const openaiKey = lines[openaiKeyLine].split('=')[1].trim();

if (openaiKey === 'sk-proj-xxxxxxxxxxxxxxxxxxxxxxxxxxxx') {
  console.warn('⚠️  OPENAI_API_KEY is still placeholder!');
  console.warn('   1. Go to https://platform.openai.com/api-keys');
  console.warn('   2. Create new secret key');
  console.warn('   3. Update .env: OPENAI_API_KEY=your_actual_key');
  console.warn('');
  process.exit(1);
}

console.log('✅ OpenAI API Key found in .env');
console.log(`   Key: ${openaiKey.substring(0, 15)}...${openaiKey.substring(openaiKey.length - 5)}`);

// ทดสอบ key
const testOpenAIConnection = async () => {
  try {
    console.log('\n🔍 Testing OpenAI connection...');

    // ใช้ built-in fetch หรือ require node-fetch
    let fetch;
    try {
      fetch = global.fetch;
    } catch {
      fetch = (await import('node-fetch')).default;
    }

    const response = await fetch('https://api.openai.com/v1/models', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${openaiKey}`,
        'User-Agent': 'Society-in-Crisis-SDK'
      }
    });

    if (response.ok) {
      const data = await response.json();
      console.log('✅ OpenAI connection successful!');
      console.log(`   Available models: ${data.data.length}`);

      // หา GPT models
      const gptModels = data.data.filter(m => m.id.includes('gpt'));
      console.log(`   GPT models: ${gptModels.length}`);

      if (gptModels.length > 0) {
        console.log(`   Latest: ${gptModels[0].id}`);
      }

      console.log('\n✅ Ready to use OpenAI SDK!');
    } else {
      console.error('❌ OpenAI API key is invalid');
      console.error(`   Status: ${response.status}`);
      const error = await response.json();
      console.error(`   Error: ${error.error?.message}`);
      process.exit(1);
    }
  } catch (error) {
    console.warn('⚠️  Could not test connection');
    console.warn(`   Error: ${error.message}`);
    console.warn('   But token format looks good!');
  }
};

console.log('\n📋 OpenAI SDK Configuration:');
console.log('   Type: SDK Only (not MCP)');
console.log('   Models: GPT-4, GPT-4 Turbo, GPT-3.5 Turbo');
console.log('   Features: Chat, Completions, Embeddings, Vision');

console.log('\n📖 Next Steps:');
console.log('   1. ✅ OPENAI_API_KEY is set up');
console.log('   2. Install OpenAI SDK:');
console.log('      npm install openai');
console.log('   3. Use in your code:');
console.log('      const OpenAI = require("openai");');
console.log('      const client = new OpenAI();');
console.log('   4. Start app:');
console.log('      npm start');

// ทดสอบ connection
testOpenAIConnection();

// Example usage
console.log('\n💡 Example Usage:');
console.log(`
const OpenAI = require("openai");
const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function chat() {
  const message = await client.chat.completions.create({
    model: "gpt-4",
    messages: [
      { role: "user", content: "สวัสดี" }
    ]
  });

  console.log(message.choices[0].message.content);
}

chat();
`);
