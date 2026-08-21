const forge = require('node-forge');
const fs = require('fs');

const CERT_FILE = './ProductionCertificate.cer';

function encryptWithCert(password, certPem) {
  const cert = forge.pki.certificateFromPem(certPem);
  const notAfter = cert.validity.notAfter;
  if (notAfter < new Date()) {
    const err = new Error(
      `ProductionCertificate.cer expired on ${notAfter.toISOString()}. ` +
        'Download a FRESH production certificate from the Daraja portal ' +
        '(Generate Security Credential section while logged in), replace this file, then re-run. ' +
        'Encrypting with an expired cert always causes M-Pesa ResultCode 2001 (initiator information is invalid).',
    );
    err.code = 'CERT_EXPIRED';
    throw err;
  }

  const publicKey = cert.publicKey;
  const encrypted = publicKey.encrypt(password, 'RSAES-PKCS1-V1_5');
  return forge.util.encode64(encrypted);
}

const password = process.argv[2] || process.env.INITIATOR_PASSWORD;
const initiatorName = process.argv[3] || process.env.INITIATOR_NAME || 'megatone';

if (!password) {
  console.log('Usage: node generate_mpesa_credential.js "YourPassword" [initiatorName]');
  console.log('Example: node generate_mpesa_credential.js "MegatoneVector96#." megatone');
  process.exit(1);
}

if (!fs.existsSync(CERT_FILE)) {
  console.error('\n❌ ProductionCertificate.cer not found in this folder.');
  console.error('Download it from https://developer.safaricom.co.ke (logged in) → Generate Security Credential → Production certificate.');
  process.exit(1);
}

const certPem = fs.readFileSync(CERT_FILE, 'utf8');

try {
  const cert = forge.pki.certificateFromPem(certPem);
  console.log('Certificate validity:', {
    notBefore: cert.validity.notBefore.toISOString(),
    notAfter: cert.validity.notAfter.toISOString(),
  });

  const credential = encryptWithCert(password, certPem);
  console.log('\n✅ SUCCESS! Add these to .env.local AND Vercel:\n');
  console.log('MPESA_B2C_INITIATOR_NAME=' + initiatorName);
  console.log('MPESA_B2C_SECURITY_CREDENTIAL=' + credential + '\n');
} catch (e) {
  console.error('\n❌ Error:', e.message);
  process.exit(1);
}
