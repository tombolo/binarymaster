const forge = require('node-forge');
const fs = require('fs');

const CERT_FILE = './ProductionCertificate.cer';

function encryptWithCert(password, certPem) {
  const cert = forge.pki.certificateFromPem(certPem);
  const publicKey = cert.publicKey;
  const encrypted = publicKey.encrypt(password, 'RSAES-PKCS1-V1_5');
  return forge.util.encode64(encrypted);
}

const password = process.argv[2] || process.env.INITIATOR_PASSWORD;

if (!password) {
  console.log('Usage: node generate_mpesa_credential.js "YourPassword"');
  process.exit(1);
}

if (!fs.existsSync(CERT_FILE)) {
  console.error('\n❌ ProductionCertificate.cer not found in this folder.');
  process.exit(1);
}

const certPem = fs.readFileSync(CERT_FILE, 'utf8');

try {
  const credential = encryptWithCert(password, certPem);
  console.log('\n✅ SUCCESS! Add these to your .env:\n');
  console.log('MPESA_B2C_INITIATOR_NAME=transact mobi');
  console.log('MPESA_B2C_SECURITY_CREDENTIAL=' + credential + '\n');
} catch (e) {
  console.error('❌ Error:', e.message);
}
