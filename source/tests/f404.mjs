import { chromium, devices } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ ...devices['iPhone 13'] });
p.on('response', r => { if (r.status()===404) console.log('404', r.url()); });
await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(8000); await b.close();
