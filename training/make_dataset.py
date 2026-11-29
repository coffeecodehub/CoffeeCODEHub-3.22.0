"""CoffeeCODEHub public-service intent training data.
No visitor conversations, user credentials, private records or personally identifying material.
The dataset is authored from public CoffeeCODEHub service categories and generic user questions.
It trains a ROUTING CLASSIFIER, not a generative language model.
"""
import json
from pathlib import Path
DATA={
 'website':[
  'Can you build my business website?', 'I want a new company website', 'How do I get a responsive website made?',
  'Do you develop ecommerce-ready websites?', 'I need a Next.js website for my startup', 'Can you redesign our website?',
  'Can you build a landing page?', 'What technologies do you use for web development?', 'Can you create a portfolio website?',
  'Need a fast website with a CMS', 'Website development services please', 'Do you make corporate websites?',
  'Mujhe professional website banwani hai', 'Meri website redesign krni hai', 'Aap web development krte ho?',
  'Mujhe online website chahiye', 'business website ki development karni hai', 'web application banwana hai',
  'ایک ویب سائٹ بنوانی ہے', 'ویب ڈویلپمنٹ کی سہولت ہے؟', 'Website ko responsive kr do',
  'Kya aap Next JS par website banatay hain?', 'Build my company landing page', 'I need a website for my shop',
 ],
 'mobile':[
  'Can you build an Android app?', 'I need an iOS mobile application', 'Do you offer Flutter apps?',
  'How much planning is needed for a mobile app?', 'Mobile app development for my business',
  'Can you make a cross-platform app?', 'I need a restaurant mobile app', 'Need React Native development',
  'How do you build a delivery app?', 'Do you support Play Store app releases?',
  'Mujhe mobile app banwani hai', 'Android app ki development?', 'iPhone ki application chahiye',
  'Flutter ka app bana saktay ho?', 'Meri app update karni hai', 'iOS aur android dono app chahiye',
  'موبائل ایپ کیسے بنواؤں؟', 'اینڈرائیڈ ایپ چاہیے', 'Can you develop mobile screens?',
  'Please make a smartphone app', 'Application ki coding aap krte ho?', 'Build an app for my clients',
 ],
 'software':[
  'Do you make custom business software?', 'Need a CRM for my company', 'Can you automate our office workflows?',
  'I need an admin dashboard system', 'Do you build SaaS portals?', 'Need an inventory management system',
  'Custom backend API development', 'Automate manual work in our company', 'I want an HR management portal',
  'We need database integration', 'Software development ki service chahiye', 'Custom software bna do',
  'Dashboard aur database ka kam', 'Mujhe ERP system banwana hay', 'Business automation ka project hai',
  'Employee portal chahiye', 'کمپنی کے لیے سافٹ ویئر چاہیے', 'Can you integrate existing software APIs?',
  'Need a reservation management backend', 'Internal business tools ka solution', 'Can you build role-based software?',
 ],
 'design':[
  'Can you design a UI/UX experience?', 'Need Figma website mockups', 'Do you make mobile app wireframes?',
  'I want a prototype before development', 'Can you improve the navigation design?', 'Need product design help',
  'Can you design a new dashboard interface?', 'UX research and user flows needed', 'We need a design system',
  'UI design ka kam krwana hai', 'Mujhe Figma design chahiye', 'Logo and branding design?',
  'User experience behtar karni hai', 'Prototype bana skte ho?', 'Mobile screens ka UI chahiye',
  'ڈیزائن اور فگما کی سہولت ہے؟', 'Can you create responsive designs?', 'Need interface mockup',
  'Can you make a sleek app design?', 'Our site needs better visual hierarchy', 'Design our customer journey',
 ],
 'seo':[
  'Do you offer technical SEO?', 'How will my business rank on Google?', 'Can you improve search engine visibility?',
  'Do you do GEO for AI search?', 'Need schema markup and sitemap', 'Can you guarantee first Google ranking?',
  'Help me optimize page speed and metadata', 'Do you build backlinks?', 'Can you audit my site SEO?',
  'Website search ranking problem', 'Mujhe SEO karwani hai', 'Google pe rank kesay karen?',
  'Meri site par traffic search se nahi aa raha', 'Aap GEO optimization krte hain?',
  'Backlinks aur indexing ka kya scene hai', 'گوگل پر رینکنگ کیسے آئے گی؟', 'Search console errors fix karna',
  'Optimize our local SEO', 'Can you help with structured data?', 'What are your SEO services?',
 ],
 'marketing':[
  'Do you manage social media marketing?', 'Need Facebook and Instagram campaigns', 'Help with paid ads',
  'Can you run digital advertising campaigns?', 'Social media content strategy',
  'Do you manage social posts for businesses?', 'Need content calendar planning',
  'Can you manage lead generation ads?', 'Marketing performance analytics',
  'Digital marketing campaign chahiye', 'Instagram marketing krwana hai', 'Ads chalani hain Facebook par',
  'Mujhe social media manager chahiye', 'Marketing se clients kese milen gay?',
  'Social media ki post banana', 'سوشل میڈیا مارکیٹنگ چاہیے', 'Run a lead campaign',
  'Build our content plan', 'Can you promote my store?', 'Need video ads strategy',
 ],
 'video':[
  'Do you edit short videos?', 'Need Instagram Reels editing', 'Can you make a promo video?',
  'Edit our product advertisement', 'Need short form video editing', 'Can you add subtitles to my clips?',
  'Video post production service?', 'We need social media video content', 'Edit corporate footage',
  'Mujhe video edit karwani hai', 'Reels editing kitne ki hoti hai', 'Video editing ki service chahiye',
  'Marketing video banana hai', 'Promo clip me effects laganay hain', 'Capcut video editing krte ho?',
  'ویڈیو ایڈیٹنگ کرنی ہے', 'Create a brand video', 'Can you edit TikTok clips?',
  'Need a product walkthrough video', 'Short videos for our website',
 ],
 'pricing':[
  'How much does a website cost?', 'Please give a quotation', 'What are your rates?',
  'How much for an app?', 'Do you offer a discount?', 'What is the estimated budget?',
  'What are your monthly fees?', 'Is the first consultation free?', 'Can I get a price estimate?',
  'Do you have service packages?', 'Website kitne mein banegi?', 'Mujhe price batao',
  'App ki qeemat kitni hai?', 'Monthly charges kya hain?', 'Kitna budget lagega?',
  'Kya koi discount hai?', 'قیمت کیا ہوگی؟', 'Rate list send kro',
  'Quotation chahiye mujhe', 'Please share your price list', 'Cost and timeline details',
 ],
 'human':[
  'I want to speak to a human agent', 'Please connect me to a real person', 'Human support please',
  'Can I talk with a representative?', 'Transfer my chat to a staff member', 'Take me to a live agent',
  'I need an actual person on chat', 'Ask your team to contact me',
  'I want to speak with your manager', 'Human takeover requested',
  'Mujhe insaan se baat karni hai', 'Human agent se connect karo', 'Mujhe real person chahiye',
  'Koi staff member online hai?', 'Mujhe call kar lo', 'Admin se baat karwao',
  'کسی انسان سے بات کرنی ہے', 'لائیو ایجنٹ چاہیے', 'Can a person reply instead of AI?',
  'Switch off the bot and connect staff', 'Talk to human support',
 ],
 'certificate':[
  'How can I get my certificate?', 'Where is my certificate request?',
  'My certificate download is not working', 'How to check my application status?',
  'Can I take the join-team quiz?', 'I submitted an application but need a certificate',
  'How do I access the applicant portal?', 'I want to join the team',
  'Are there internships?', 'How do I apply for a role?',
  'Certificate kahan se milega?', 'Mera application portal open nahi hota',
  'Team join karni hai', 'Quiz kab milega?', 'Internship certificate chahiye',
  'Mujhe team mein apply karna hai', 'سرٹیفکیٹ کیسے ملے گا؟',
  'Job application status check karna hai', 'I need assessment login',
  'How do I download my joining certificate?',
 ],
 'contact':[
  'What is your email address?', 'How can I contact CoffeeCODEHub?', 'Do you have a WhatsApp number?',
  'Where is your office?', 'Share your contact phone number', 'How do I send a project brief?',
  'Can I email your team?', 'Do you have a contact page?', 'How can I reach you?',
  'Apka contact number kya hai?', 'Email address bata dein', 'WhatsApp per kaise rabta karein',
  'Kahan office hai?', 'Mujhe aapse contact karna hai', 'Apni company ka number dein',
  'فون نمبر کیا ہے؟', 'ای میل پر کیسے رابطہ ہوگا؟', 'I need your location',
  'What are your support contacts?', 'Where to submit my information?',
 ],
 'general':[
  'Hello', 'Hi there', 'Assalam o alaikum', 'Good morning', 'Hey',
  'Thank you', 'Thanks for the reply', 'How are you?', 'Can you help?',
  'What does CoffeeCODEHub do?', 'Tell me about your company', 'Who are you?',
  'Aap kon hain?', 'Salam', 'Shukriya', 'Mujhe help chahiye',
  'السلام علیکم', 'شکریہ', 'Tell me something about your agency',
  'I have a question', 'Thanks so much',
 ],
}

def main():
 out=Path(__file__).parent/'data'/'intent_examples.jsonl'
 rows=[{'text':x,'intent':intent} for intent,examples in DATA.items() for x in examples]
 out.write_text(''.join(json.dumps(r,ensure_ascii=False)+'\n' for r in rows),encoding='utf-8')
 print(f'Wrote {len(rows)} labeled synthetic examples across {len(DATA)} intents: {out}')
if __name__=='__main__':main()
