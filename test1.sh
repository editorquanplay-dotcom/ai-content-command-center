#!/bin/bash
COOKIE='sb=yz9GaH5QctsDZLHJ3oBH2gfO; ps_l=1; ps_n=1; datr=o0JmaP5cP1vELtwwlQ9GrHno; c_user=100053178758579; dpr=0.800000011920929; wd=1501x1148; presence=C%7B%22t3%22%3A%5B%5D%2C%22utc3%22%3A1781000298021%2C%22v%22%3A1%7D; fr=17saoQzPQsArbjDhD.AWfZhTH7UiGd6rlgOKDbg3lKvbj_aItfi0xyaEdb-Ocwt7f-rDk.BqKAB6..AAA.0.0.BqKAB6.AWelwh62YI3oNcSiBtfV9-9maqE; xs=43%3AiO_qJcqx4ucg-w%3A2%3A1763621736%3A-1%3A-1%3A%3AAcxyPvbIF769uwpsDXicRreX2Q09dFFu-CvRiMYqP0EyqQ'
FB_DTSG='NAfx9c6jfoE104GtIU0IiXW8vGPOktkcpgI30QIqnBNp30WVEqOmFDg:43:1763621736'
LSD='3sQ7-CqblJZuAId9qx_75W'
JAZOEST='25335'
USER_ID='100053178758579'
DOC_ID='27261115490222085'
MSG="Test V61 $(date '+%H:%M:%S %d/%m') - AI Content Command Center"
TS=$(date +%s%3N)
IDEM="client:${TS}:$(cat /dev/urandom | tr -dc 'a-z0-9' | head -c 10)_FEED"
SID="${TS}_$(cat /dev/urandom | tr -dc 'a-z0-9' | head -c 10)"
VAR="{\"input\":{\"composer_entry_point\":\"inline_composer\",\"composer_source_surface\":\"timeline\",\"idempotence_token\":\"${IDEM}\",\"source\":\"WWW\",\"attachments\":[],\"audience\":{\"privacy\":{\"allow\":[],\"base_state\":\"FRIENDS\",\"deny\":[],\"tag_expansion_state\":\"UNSPECIFIED\"}},\"message\":{\"ranges\":[],\"text\":\"${MSG}\"},\"with_tags_ids\":null,\"inline_activities\":[],\"text_format_preset_id\":\"0\",\"logging\":{\"composer_session_id\":\"${SID}\"},\"actor_id\":\"${USER_ID}\",\"client_mutation_id\":\"1\"},\"feedLocation\":\"TIMELINE\",\"feedbackSource\":0,\"focusCommentID\":null,\"gridMediaWidth\":230,\"groupID\":null,\"scale\":1,\"privacySelectorRenderLocation\":\"COMET_STREAM\",\"renderLocation\":\"timeline\",\"useDefaultActor\":false,\"isFeed\":false,\"isFundraiser\":false,\"isFunFactPost\":false,\"isGroup\":false,\"isEvent\":false,\"isTimeline\":true,\"isSocialLearning\":false,\"isPageNewsFeed\":false,\"isProfileReviews\":false,\"isWorkSharedDraft\":false}"
BODY="fb_dtsg=$(python3 -c "import urllib.parse; print(urllib.parse.quote('${FB_DTSG}'))")&lsd=${LSD}&jazoest=${JAZOEST}&__user=${USER_ID}&__a=1&av=${USER_ID}&__req=1&dpr=1&__ccg=EXCELLENT&__comet_req=15&fb_api_caller_class=RelayModern&fb_api_req_friendly_name=ComposerStoryCreateMutation&server_timestamps=true&doc_id=${DOC_ID}&variables=$(python3 -c "import urllib.parse; print(urllib.parse.quote('${VAR}'))")"
echo "=== Posting: ${MSG} ==="
RESP=$(curl -s -X POST 'https://www.facebook.com/api/graphql/' -H "Cookie: ${COOKIE}" -H 'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36' -H 'Content-Type: application/x-www-form-urlencoded' -H 'Origin: https://www.facebook.com' -H "Referer: https://www.facebook.com/profile.php?id=${USER_ID}" -H "X-FB-LSD: ${LSD}" -H 'X-FB-Friendly-Name: ComposerStoryCreateMutation' -H 'Sec-Fetch-Site: same-origin' -H 'Sec-Fetch-Mode: cors' -H 'Sec-Fetch-Dest: empty' -H 'Accept: */*' -d "${BODY}")
echo "${RESP}" | head -c 1000
echo ""
if echo "${RESP}" | grep -q "story_create"; then
echo "=== SUCCESS ==="
echo "${RESP}" | python3 -c "
import sys,json
for l in sys.stdin:
 l=l.strip()
 if not l: continue
 try:
  o=json.loads(l)
  if 'data' in o and 'story_create' in o.get('data',{}):
   s=o['data']['story_create'].get('story',{})
   print('Story ID:',s.get('id',''))
   print('URL:',s.get('url',''))
 except: pass
" 2>/dev/null
elif echo "${RESP}" | grep -q "1357001"; then
echo "=== Cookie expired ==="
else
echo "=== Check response ==="
fi
