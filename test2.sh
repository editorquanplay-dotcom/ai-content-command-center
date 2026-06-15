#!/bin/bash
# === TEST 2: Extract EAAG token from business.facebook.com ===
# If EAAG found -> can post image/album/video via Graph API

COOKIE='sb=yz9GaH5QctsDZLHJ3oBH2gfO; ps_l=1; ps_n=1; datr=o0JmaP5cP1vELtwwlQ9GrHno; c_user=100053178758579; dpr=0.800000011920929; wd=1501x1148; presence=C%7B%22t3%22%3A%5B%5D%2C%22utc3%22%3A1781000298021%2C%22v%22%3A1%7D; fr=17saoQzPQsArbjDhD.AWfZhTH7UiGd6rlgOKDbg3lKvbj_aItfi0xyaEdb-Ocwt7f-rDk.BqKAB6..AAA.0.0.BqKAB6.AWelwh62YI3oNcSiBtfV9-9maqE; xs=43%3AiO_qJcqx4ucg-w%3A2%3A1763621736%3A-1%3A-1%3A%3AAcxyPvbIF769uwpsDXicRreX2Q09dFFu-CvRiMYqP0EyqQ'

echo "=== Extracting EAAG token from business.facebook.com ==="

HTML=$(curl -s -L 'https://business.facebook.com/business_locations/' \
  -H "Cookie: ${COOKIE}" \
  -H 'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36' \
  -H 'Accept: text/html,application/xhtml+xml' \
  -H 'Accept-Language: vi-VN,vi;q=0.9,en;q=0.8')

EAAG=$(echo "${HTML}" | grep -oP 'EAAG[a-zA-Z0-9]+' | head -1)

if [ -n "${EAAG}" ]; then
  echo "=== EAAG TOKEN FOUND ==="
  echo "Token: ${EAAG}"
  echo ""
  echo "Token length: ${#EAAG}"
  echo ""
  echo ">>> You can now test image/album/video posts! <<<"
  echo ""
  echo "Export for next tests:"
  echo "export EAAG_TOKEN='${EAAG}'"
else
  echo "=== NO EAAG TOKEN FOUND ==="
  echo ""
  echo "Trying alternative: business.facebook.com/content_management/ ..."
  HTML2=$(curl -s -L 'https://business.facebook.com/content_management/' \
    -H "Cookie: ${COOKIE}" \
    -H 'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36' \
    -H 'Accept: text/html')
  EAAG2=$(echo "${HTML2}" | grep -oP 'EAAG[a-zA-Z0-9]+' | head -1)

  if [ -n "${EAAG2}" ]; then
    echo "=== EAAG TOKEN FOUND (from content_management) ==="
    echo "Token: ${EAAG2}"
    echo "export EAAG_TOKEN='${EAAG2}'"
  else
    echo "Trying: business.facebook.com main page..."
    HTML3=$(curl -s -L 'https://business.facebook.com/' \
      -H "Cookie: ${COOKIE}" \
      -H 'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36' \
      -H 'Accept: text/html')
    EAAG3=$(echo "${HTML3}" | grep -oP 'EAAG[a-zA-Z0-9]+' | head -1)

    if [ -n "${EAAG3}" ]; then
      echo "=== EAAG TOKEN FOUND (from business main) ==="
      echo "Token: ${EAAG3}"
      echo "export EAAG_TOKEN='${EAAG3}'"
    else
      echo "=== ALL ATTEMPTS FAILED ==="
      echo "Cannot extract EAAG. Media posts (image/album/video) will NOT work."
      echo "Only text posts via GraphQL are available."
      echo ""
      echo "Checking response (first 500 chars):"
      echo "${HTML}" | head -c 500
    fi
  fi
fi
