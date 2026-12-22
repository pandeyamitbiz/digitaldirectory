/** Invented content in the same markup as the government sites. No real numbers or people. */
export const page = (body: string, updated = '07.05.2021'): string => `<!doctype html><html><body>
<nav><ul><li>Menu Helpline – 1999</li></ul></nav>
<main id="SkipContent"><h1>Page</h1>${body}</main>
<footer><p>Last Updated: <strong> ${updated} </strong></p></footer></body></html>`

const row = (cells: string[], tag = 'td'): string => `<tr>${cells.map((c) => `<${tag}>${c}</${tag}>`).join('')}</tr>`
export const table = (head: string[], ...rows: string[][]): string => `<table>${row(head, 'th')}${rows.map((r) => row(r)).join('')}</table>`

export const helplineList = page(`<ul><li>CORONA CONTROL ROOM – <strong>05452-200001</strong></li></ul>
<ul><li>Ambulance Service – <strong>102 &amp; 108</strong></li><li>Women Helpline – <strong>1090</strong></li>
<li>Disaster helpline no:-<strong>9000000001</strong></li></ul>`)
export const helplineTable = page(table(['Helpline Number', 'Description'], ['18001234567  /   14499', 'Example helpline'], ['1090', 'Crime Stopper'], ['1075', 'Covid-19']))

export const directory = page(table(['Designation', 'Office', 'Residence', 'CUG Mobile'],
  ['District Magistrate', '200001, 200002', '200099', '9000000010'],
  ['SDM Northtown', '', '', '9000000011'],
  ['Keeper of Clocks', '20000', '', '——-']))
export const whosWho = page(table(['Name', 'Designation', 'Email', 'Address', 'Phone', 'Fax'],
  ['Shri Example Person', 'District Magistrate', 'dmexample[at]nic[dot]in', 'Collectorate', '+919000000099', '']))

export const utilities = page(`<ul><li class="public-utlty-catg"><h2>District Hospital</h2><ul>
<li><svg></svg> Main Road</li><li><strong>Phone :</strong> 05452-20001</li><li><strong>Website Link :</strong> <a href="#">http://hospital.example.gov.in</a></li>
<li><strong>Pincode :</strong> 222001</li></ul></li></ul>`)

export const service = page('<p>About.</p><p><a class="weburl" href="http://complaints.example.gov.in">x</a></p><h2 class="heading4">Supply Office</h2><p><strong>PIN Code</strong> : 222001<br><strong>Phone</strong> : 18001234567</p>')

export const tehsils = page(table(['SN', 'Name of Tehsil'], ['1', 'Mariyahu'], ['2', 'Northtown (Sadar)']))
const gp = (n: string): string => `${n}(Gram Panchayat)-Block One(Kshetra Panchayat)-Test(Zilla Panchayat)`
export const villages = page(table(['S No', 'Sub-District', 'Village Code', 'Village Name', 'LGD Code', 'Gram Panchayat/ULB  Name'],
  ['1', 'Mariahu', '100001', 'Shri Rampur', '50001', gp('Rampur')],
  ['2', 'Mariahu', '100002', 'Alipur', '50001', gp('Rampur')],
  ['3', 'Northtown', '100003', 'Old Bazar', '60001', 'Northtown(Municipality)'],
  ['4', 'Mariahu', '100004', 'Far Bazar', '60001', 'Northtown(Municipality)'],
  ['5', 'Mariahu', '100006', 'Far Bazar 2', '60001', 'Northtown(Municipality)'],
  ['6', 'Northtown', '100005', 'Lone', '', ''],
  ['7', 'Nowhere', '100007', 'Lost', '', '']))
