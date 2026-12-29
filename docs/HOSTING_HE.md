# העלאת האתר לכתובת הקבועה

**הוחלט ב-2026-12-29:** הכתובת היא `https://jawlwebsite.github.io/JAwL-Test/`, ב-GitHub Pages. האפליקציה ב-`/JAwLive/` נשארת כמו שהיא.

**עוד לא אושרו:** הפרויקט שישמש אנשים אמיתיים, התקנת 0061, המיזוג ל-`main` והפרסום. עד אז לא משנים שום הגדרה.

| | שלב | מי | אישור נפרד |
|---|---|---|---|
| 1 | לסיים את `docs/HOSTED_ACCEPTANCE_HE.md` עד פתיחת ההצבעה | המייסד, והבודק קורא נתונים | ניתן ב-2026-12-28 |
| 2 | לבחור פרויקט Supabase. ל-JAwL-Test יש נתוני בדיקה שנשארים בהיסטוריה. פרויקט נקי דורש התקנה מלאה | המייסד | כן |
| 3 | להתקין 0061 בפרויקט, ולבדוק שהנתונים הקודמים זהים | סשן התחזוקה | כן |
| 4 | Turnstile: להוסיף את השם `jawlwebsite.github.io` ולהשאיר את `localhost` | המייסד | לא |
| 5 | GitHub, Settings, Secrets and variables, Actions, Variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (המפתח הציבורי החדש, `sb_publishable_...`, אחרי פריסת הפונקציות לפי `docs/SECURITY.md`), `VITE_TURNSTILE_SITE_KEY` | המייסד | לא |
| 6 | מיזוג `dev/reconciliation` ל-`main`. המיזוג מחליף את הפרסום האוטומטי בפרסום ידני | סשן התחזוקה | כן |
| 7 | Supabase, Authentication, URL Configuration: Site URL ו-Redirect URL לכתובת החדשה, כולל `/` בסוף | המייסד | לא |
| 8 | Supabase, Edge Functions, Secrets: `ALLOWED_ORIGIN` = `https://jawlwebsite.github.io`, בלי נתיב ובלי `/` בסוף. מכאן הרשמה, שחזור ותמונות לא עובדים מ-localhost | המייסד | לא |
| 9 | GitHub: משתנה `JAWL_APPROVED_SHA` עם מזהה הקומיט המלא, ואז Actions, הפעלה ידנית על `main` עם אותו מזהה | המייסד | כן, לכל פרסום |
| 10 | בדיקה בטלפון: ספירלה, כניסה, הרשמה, תמונה, התקנה למסך הבית | המייסד | לא |

לעולם לא מכניסים ל-GitHub את Secret key, `service_role`, הסוד של Turnstile או סיסמה.

## חזרה לאחור

מפרסמים שוב קומיט קודם שמתאים למסד הנתונים, ומחזירים את `ALLOWED_ORIGIN`. מיגרציות לא מבטלים.

## מגבלות

- כל האתרים תחת `jawlwebsite.github.io` חולקים את אחסון הדפדפן. אתר אחר שם יכול לקרוא כניסה שמורה. דומיין נפרד פותר את זה.
- GitHub Pages אינו שרת מתווך, ולכן מגבלת 60 ההרשמות בשעה משותפת לכולם.
- הכתובת סוגרת חסם אחד בלבד. השאר ב-`docs/LAUNCH_READINESS_HE.md`, ועד שייסגרו לא מזמינים אנשים אמיתיים.

נבדק מקומית: הבנייה עובדת מתחת לנתיב, בלי קבצים חסרים. לא נבדק ב-GitHub Pages עצמו.
