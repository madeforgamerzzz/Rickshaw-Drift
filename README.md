# রিকশা ড্রিফট: গলি ভার্সন

## কম্পিউটারে চালানো
1. zip-এর উপর ডান ক্লিক → **Extract All** (zip-এর ভেতর থেকে সরাসরি চালাবেন না, গান বাজবে না)।
2. গান রাখুন `audio/music/` ফোল্ডারে: `bgmusic1.mp3`, `bgmusic2.mp3`।
3. গলার ফাইল রাখুন `audio/voice/` ফোল্ডারে: `angry_high.mp3`, `chintai_alert.mp3`, `dhakka.mp3`, `good_drive.mp3`, `Jorecalaise.mp3`, `mob_caught.mp3`, `police_chase.mp3`, `survived.mp3`।
4. `index.html` ডাবল ক্লিক করুন, নাম লিখে "ঢুকুন" চাপুন। সেটিংসের নিচে দেখাবে কয়টা অডিও পাওয়া গেছে।

## মোবাইলে চালানো
**উপায় ১ (সবচেয়ে সহজ, লিংক শেয়ার করা যায়): GitHub Pages**
1. GitHub-এ নতুন public repo খুলুন, যেমন `rickshaw-drift`।
2. `index.html`, `dialogues.js` আর পুরো `audio` ফোল্ডার আপলোড করুন (Add file → Upload files, টেনে ছেড়ে দিন)।
3. Settings → Pages → Source: "Deploy from a branch", branch `main`, folder `/root` → Save।
4. এক-দুই মিনিট পর `https://<আপনার-ইউজারনেম>.github.io/rickshaw-drift/` মোবাইলে খুলুন।

**উপায় ২ (একই Wi-Fi):** কম্পিউটারে Node থাকলে এই ফোল্ডারে `npx serve .` চালান, তারপর মোবাইলে `http://<কম্পিউটারের-IP>:3000` খুলুন।

## কন্ট্রোল (সেটিংস থেকে বদলানো যায়)
| কাজ | কী |
|---|---|
| প্যাডেল / ব্রেক | W, ↑ / S, ↓ |
| বামে / ডানে | A, ← / D, → |
| ড্রিফট | Shift (ঘোরানোর সাথে চেপে ধরুন, তারপর ছাড়ুন) |
| বুস্ট | E, J |
| বেল | Space |
| পজ | Esc, P |

মোবাইলে পর্দার বাটন, গাড়ি নিজে চলে।

## বদলাতে চাইলে
যাত্রীর সংলাপ `dialogues.js`-এ (সেভ করে রিফ্রেশ দিলেই হয়)। দাম, ক্ষমতা, লেভেল `src/data.js`-এ; সেটা বদলালে:

    npm install
    node build.mjs

সেভ (কয়েন, রিকশা, লেভেল) থাকে ব্রাউজারে।

## কৃতিত্ব
Three.js (MIT), Baloo Da 2 ফন্ট (SIL OFL 1.1)। কোড লিখেছে Claude (AI)।
