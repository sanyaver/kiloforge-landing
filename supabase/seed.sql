-- Realistic demo rows so the gallery is never empty during the demo.
-- These point at placeholder URLs; replace with real generated pages before the demo (M4).
insert into public.pages (idea, page_id, url, status, spec)
values
  (
    'An AI tutor app that helps kids learn math through games',
    'ai-math-tutor-kids-d4a1',
    'https://ai-math-tutor-kids-d4a1.vercel.app',
    'ready',
    '{"page_id":"ai-math-tutor-kids-d4a1","idea":"An AI tutor app that helps kids learn math through games","brand":{"name":"NumberQuest","tagline":"Math adventures that kids beg to keep playing"},"layout":"centered","theme":{"primary":"#4f46e5","secondary":"#06b6d4","bg":"#ffffff","font":"Inter"},"hero":{"headline":"Turn math practice into an adventure","sub":"NumberQuest adapts to each child, turning fractions and times-tables into quests they actually want to finish.","cta_label":"Start free trial","cta_href":"#signup"},"sections":["hero","features","testimonials","cta-band"],"features":[{"title":"Adaptive levels","description":"Difficulty adjusts in real time to keep kids in the sweet spot.","icon":"sparkles"},{"title":"Parent dashboard","description":"See exactly what your child mastered this week.","icon":"chart"},{"title":"Offline mode","description":"Quests work on the bus, on a plane, anywhere.","icon":"wifi-off"}],"testimonials":[{"quote":"My daughter asks to do MORE math now. I never thought I''d say that.","author":"Priya S.","role":"Parent of a 3rd grader"}],"faq":[],"footer":{"note":"NumberQuest — learning that feels like play."}}'::jsonb
  ),
  (
    'A marketplace connecting local dog walkers with busy owners',
    'local-dog-walkers-9b2e',
    'https://local-dog-walkers-9b2e.vercel.app',
    'ready',
    '{"page_id":"local-dog-walkers-9b2e","idea":"A marketplace connecting local dog walkers with busy owners","brand":{"name":"PawPath","tagline":"Trusted walks for the dog you love"},"layout":"split","theme":{"primary":"#16a34a","secondary":"#f59e0b","bg":"#ffffff","font":"Poppins"},"hero":{"headline":"Vetted dog walkers, a tap away","sub":"PawPath matches your pup with background-checked walkers nearby. Live GPS, photo updates, total peace of mind.","cta_label":"Find a walker","cta_href":"#signup"},"sections":["hero","features","testimonials","faq","cta-band"],"features":[{"title":"Background-checked","description":"Every walker is vetted and insured.","icon":"shield"},{"title":"Live GPS walks","description":"Watch the route in real time, get photos at the end.","icon":"map"},{"title":"Flexible booking","description":"One-off or recurring — book in under a minute.","icon":"calendar"}],"testimonials":[{"quote":"I can finally work late without guilt. The photo updates make my day.","author":"Marcus T.","role":"PawPath owner"}],"faq":[{"q":"Are walkers insured?","a":"Yes — every walker carries liability coverage through PawPath."}],"footer":{"note":"PawPath — happier dogs, calmer humans."}}'::jsonb
  ),
  (
    'SaaS tool for freelancers to send invoices and get paid faster',
    'freelancer-invoicing-1c77',
    'https://freelancer-invoicing-1c77.vercel.app',
    'ready',
    '{"page_id":"freelancer-invoicing-1c77","idea":"SaaS tool for freelancers to send invoices and get paid faster","brand":{"name":"Paid","tagline":"Invoices out, money in — faster"},"layout":"feature-grid","theme":{"primary":"#0ea5e9","secondary":"#8b5cf6","bg":"#ffffff","font":"Inter"},"hero":{"headline":"Get paid 2x faster","sub":"Paid turns your work into a polished invoice in seconds and chases late payers so you don''t have to.","cta_label":"Send your first invoice","cta_href":"#signup"},"sections":["hero","features","faq","cta-band"],"features":[{"title":"60-second invoices","description":"Templates that look like you charge what you''re worth.","icon":"file"},{"title":"Auto-reminders","description":"Polite nudges go out on schedule, automatically.","icon":"bell"},{"title":"Instant payouts","description":"Card, ACH, and wallets — money lands fast.","icon":"bolt"}],"testimonials":[],"faq":[{"q":"What does it cost?","a":"Free for your first 3 invoices a month, then $12/mo unlimited."}],"footer":{"note":"Paid — for people who do the work."}}'::jsonb
  );
