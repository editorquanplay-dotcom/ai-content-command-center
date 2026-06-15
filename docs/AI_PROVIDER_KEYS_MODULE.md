# Module cÃ i Ä‘áº·t API AI

ÄÃ£ bá»• sung:
- Prisma model AiProviderKey
- API route /api/ai-keys
- Page /account/api-keys
- MÃ£ hÃ³a API key báº±ng AES-256-GCM
- Há»— trá»£ OpenAI, Claude, Gemini
- CÃ³ provider máº·c Ä‘á»‹nh Ä‘á»ƒ sau nÃ y Content Studio chá»n model linh hoáº¡t

Sau khi cháº¡y script:
1. ThÃªm AI_KEYS_ENCRYPTION_SECRET vÃ o .env
2. Cháº¡y:
   npx prisma generate
   npx prisma migrate dev --name add_ai_provider_keys
3. Restart app:
   npm run dev
4. Má»Ÿ:
   http://localhost:3000/account/api-keys