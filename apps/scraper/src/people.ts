/** Words that show a name belongs to a business or institution, not to a person. */
const BUSINESS_WORD = /clinic|hospital|nursing|dental|diagnos|patholog|path ?lab|medical|medicine|pharma|physio|centre|center|college|school|academy|institut|universit|coaching|classes|tutorial|librar|store|shop|mart\b|market|bazaar|bazar|traders?|trading|enterpris|agenc|jewel|garment|cloth|textile|saree|sari\b|fashion|boutique|tailor|electr|mobile|computer|cyber|digital|photo|studio|print|press\b|hotel|restaurant|dhaba|cafe|sweets?|bakery|caterers?|foods?|kirana|general|provision|motors?|auto|tyres?|garage|service|solution|associates|company|\bco\b|limited|\bltd|pvt|private|industr|works?\b|furniture|hardware|steel|cement|marble|tiles|paints?|plywood|salon|parlou?r|beauty|makeover|spa\b|gym|fitness|yoga|travels?|tours?|transport|logistic|courier|bank|finance|insurance|property|properties|builders?|construction|developers?|foundation|trust|society|ngo|farm|dairy|nursery|seeds|agro|house|palace|lawn|resort|guest|lodge|residency|inn\b|petrol|fuels?|filling|gas\b|oils?|books?|gallery|emporium|collection|point|zone|world|hub|corner|group|&|vidyalay|vidhyalay|vidyapith|sansthan|shiksha|pathshala|shishu mandir|kids\b|kinder|madarsa|jamia|polytechnic|kendra|bhandar|vastralay|nidan|chikitsal|homeo|ayurved|labs?\b|hearing|optic|marriage|wedding|vatika|hall\b|bakers?|jalpan|halwai|mishthan|chaat|pizza|bakery|parlor|communication|batter|building material|plywood|alumin|loans?\b|insur|securities|opticals|tents?\b|decor|showroom|sales|supplier|motel|hostel|studios?|event|tractor|honda|hero\b|bajaj|tvs|mahindra|hyundai|fire|security|क्लिनिक|कोचिंग|एकेडमी|हाईस्कूल|रेस्टोरेंट|ढाबा|मिष्ठान|हॉस्पिटल|अस्पताल|स्टोर|दुकान|विद्यालय|कॉलेज|स्कूल|होटल|सेंटर|ज्वेलर्स|इंटरप्राइजेज|ट्रेडर्स|संस्थान|इंस्टीट्यूट/i
const PERSON_TITLE = /^(dr|doctor|adv|advocate|ca|cs|er|engineer|mr|mrs|ms|prof|professor|shri|smt|shrimati|pandit|pt|डॉ|डा|श्री|श्रीमती|एडवोकेट)[.\s]/i
const SURNAME = /^(singh|yadav|kumar|kumari|gupta|maurya|mourya|mishra|misra|pandey|pandy|tiwari|tripathi|khan|ansari|verma|varma|sharma|patel|dubey|dwivedi|chaturvedi|srivastava|srivastav|shrivastava|jaiswal|jaysawal|chauhan|chaudhary|chaurasiya|chaurasia|vishwakarma|prajapati|nishad|rai|ray|upadhyay|upadhyaya|shukla|seth|soni|sahu|saroj|gautam|bind|pal|rajbhar|agrahari|kesarwani|modanwal|siddiqui|sheikh|shaikh|ahmad|ahmed|ali|alam|hussain|husain|devi|begum|bharti|bharati|kannaujia|kushwaha|baranwal|mehta|jain|agrawal|agarwal|सिंह|यादव|कुमार|गुप्ता|मौर्य|मौर्या|मिश्रा|पाण्डेय|पांडेय|तिवारी|खान|वर्मा|शर्मा|पटेल|दुबे)$/i
const AGENT = /\b(agent|advisor|adviser|consultant)\b\s*[:–-]/i

export const hasBusinessWord = (name: string): boolean => BUSINESS_WORD.test(name)

/** A doctor's or lawyer's field of work does not make the listing a clinic or a firm. */
const FIELD_OF_WORK = /\bgeneral\b|\bmedicine\b|&|\b\w*(physician|surgeon|dermatologist|dentist|specialist|doctor|consultant)\b/gi

/** True when a listing looks like one private person. People join the directory only by their own choice. */
export function looksLikePerson(name: string): boolean {
  if (AGENT.test(name)) return true
  if (PERSON_TITLE.test(name)) return !BUSINESS_WORD.test(name.replace(FIELD_OF_WORK, ' '))
  if (BUSINESS_WORD.test(name)) return false
  const words = name.split(/[\s.,()-]+/).filter(Boolean)
  return words.length >= 2 && words.length <= 4 && SURNAME.test(words.at(-1)!)
}
