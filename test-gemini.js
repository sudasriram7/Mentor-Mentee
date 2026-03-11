require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

async function testGemini() {
    try {
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        
        // Try different model names
        const modelNames = [
            'gemini-pro',
            'gemini-1.5-pro',
            'gemini-1.5-flash',
            'models/gemini-pro',
            'models/gemini-1.5-pro',
            'models/gemini-1.5-flash'
        ];
        
        for (const modelName of modelNames) {
            try {
                console.log(`Testing model: ${modelName}`);
                const model = genAI.getGenerativeModel({ model: modelName });
                const result = await model.generateContent('Hello');
                console.log(`✓ ${modelName} works!`);
                console.log(`Response: ${result.response.text()}`);
                break;
            } catch (error) {
                console.log(`✗ ${modelName} failed: ${error.message}`);
            }
        }
        
    } catch (error) {
        console.error('General Error:', error.message);
    }
}

testGemini();