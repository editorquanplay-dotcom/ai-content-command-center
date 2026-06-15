# V62 n8n workflow requirements

Webhook: POST /webhook/app-publish-v62

Input from app:
{
  "post_id": "...",
  "source": "app",
  "request_id": "...",
  "secret": "optional or x-app-secret header"
}

Nodes:
1. Webhook Trigger
2. Validate Secret
3. Read Calendar page by post_id
4. Read Channel Settings by page/platform
5. Normalize Payload
6. IF platform facebook_page
   - Graph API fanpage token
7. IF platform facebook_profile
   - GraphQL/cURL data from channel sheet
8. IF platform tiktok
   - Official token or cURL/cookie data
9. IF platform youtube
   - refresh token -> upload
10. Build Unified Response
11. Update Calendar row
12. Respond Result

Do not update sheet con theo page. Only Calendar page is source of truth.
