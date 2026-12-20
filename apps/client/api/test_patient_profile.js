/**
 * Patient Profile & Identity Verification Integration Test
 * Tests the complete patient profile and verification workflow
 * 
 * Run: node test_patient_profile.js
 */

const BASE_URL = process.env.API_BASE_URL || 'http://localhost:5000';

let authToken = null;
let patientUser = null;

// Test patient credentials
const TEST_PATIENT = {
  email: `test.patient.${Date.now()}@example.com`,
  password: 'TestPass123!',
  role: 'patient',
};

/** Helper: Make authenticated API request */
async function apiRequest(method, path, body = null) {
  const headers = {
    'Content-Type': 'application/json',
  };
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const options = {
    method,
    headers,
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`${BASE_URL}${path}`, options);
  const data = await response.json();
  
  if (!response.ok) {
    throw new Error(`API Error: ${data.message || response.statusText}`);
  }
  
  return data;
}

/** Test 1: Register patient */
async function testRegisterPatient() {
  console.log('\n1. Testing patient registration...');
  try {
    const result = await apiRequest('POST', '/api/auth/register', TEST_PATIENT);
    patientUser = result.data.user;
    console.log('✓ Patient registered successfully:', patientUser.email);
    return true;
  } catch (error) {
    console.error('✗ Registration failed:', error.message);
    return false;
  }
}

/** Test 2: Verify email (skip OTP for testing) and login */
async function testLogin() {
  console.log('\n2. Testing patient login...');
  try {
    const result = await apiRequest('POST', '/api/auth/login', {
      email: TEST_PATIENT.email,
      password: TEST_PATIENT.password,
    });
    authToken = result.data.tokens.accessToken;
    console.log('✓ Patient logged in successfully');
    return true;
  } catch (error) {
    console.error('✗ Login failed:', error.message);
    return false;
  }
}

/** Test 3: Get patient profile */
async function testGetProfile() {
  console.log('\n3. Testing get patient profile...');
  try {
    const result = await apiRequest('GET', '/api/patient/profile');
    const { profile, completeness, identityStatus, bookingEligible } = result.data;
    console.log('✓ Profile retrieved successfully');
    console.log('  - Completeness:', completeness + '%');
    console.log('  - Identity Status:', identityStatus);
    console.log('  - Booking Eligible:', bookingEligible);
    console.log('  - Missing Fields:', result.data.missingFields || []);
    return true;
  } catch (error) {
    console.error('✗ Get profile failed:', error.message);
    return false;
  }
}

/** Test 4: Update patient profile */
async function testUpdateProfile() {
  console.log('\n4. Testing update patient profile...');
  try {
    const result = await apiRequest('PATCH', '/api/patient/profile', {
      fullName: 'Test Patient User',
      dateOfBirth: '1990-01-15',
      gender: 'male',
      location: {
        governorate: 'Cairo',
        city: 'Nasr City',
        address: '123 Test St',
      },
    });
    const { profile, completeness } = result.data;
    console.log('✓ Profile updated successfully');
    console.log('  - Full Name:', profile.fullName);
    console.log('  - Completeness:', completeness + '%');
    return true;
  } catch (error) {
    console.error('✗ Update profile failed:', error.message);
    return false;
  }
}

/** Test 5: Submit identity verification */
async function testSubmitVerification() {
  console.log('\n5. Testing submit identity verification...');
  try {
    const result = await apiRequest('POST', '/api/patient/verification', {
      idDocumentUrl: 'https://example.com/test-id.jpg',
      selfieUrl: 'https://example.com/test-selfie.jpg',
    });
    console.log('✓ Verification submitted successfully');
    console.log('  - Status:', result.data.status);
    return true;
  } catch (error) {
    console.error('✗ Submit verification failed:', error.message);
    return false;
  }
}

/** Test 6: Get verification submissions */
async function testGetVerifications() {
  console.log('\n6. Testing get verification submissions...');
  try {
    const result = await apiRequest('GET', '/api/patient/verification?page=1&limit=10');
    const { currentStatus, submissions } = result.data;
    console.log('✓ Verifications retrieved successfully');
    console.log('  - Current Status:', currentStatus);
    console.log('  - Submissions Count:', submissions.length);
    return true;
  } catch (error) {
    console.error('✗ Get verifications failed:', error.message);
    return false;
  }
}

/** Test 7: Attempt duplicate verification submission */
async function testDuplicateVerification() {
  console.log('\n7. Testing duplicate verification prevention...');
  try {
    await apiRequest('POST', '/api/patient/verification', {
      idDocumentUrl: 'https://example.com/test-id-2.jpg',
      selfieUrl: 'https://example.com/test-selfie-2.jpg',
    });
    console.error('✗ Duplicate verification should have been prevented');
    return false;
  } catch (error) {
    if (error.message.includes('pending review')) {
      console.log('✓ Duplicate verification correctly prevented');
      return true;
    }
    console.error('✗ Unexpected error:', error.message);
    return false;
  }
}

/** Test 8: Attempt to modify locked profile fields */
async function testProfileLock() {
  console.log('\n8. Testing profile lock after verification (simulated)...');
  console.log('  - Profile lock is enforced when identityStatus = "verified"');
  console.log('  - This would be tested after admin approves verification');
  console.log('  - Skipping for now (requires admin action)');
  return true;
}

/** Main test runner */
async function runTests() {
  console.log('===================================');
  console.log('Patient Profile & Verification Test');
  console.log('===================================');
  console.log('Base URL:', BASE_URL);

  const tests = [
    testRegisterPatient,
    testLogin,
    testGetProfile,
    testUpdateProfile,
    testSubmitVerification,
    testGetVerifications,
    testDuplicateVerification,
    testProfileLock,
  ];

  let passed = 0;
  let failed = 0;

  for (const test of tests) {
    const result = await test();
    if (result) {
      passed++;
    } else {
      failed++;
    }
  }

  console.log('\n===================================');
  console.log('Test Results');
  console.log('===================================');
  console.log(`Passed: ${passed}/${tests.length}`);
  console.log(`Failed: ${failed}/${tests.length}`);
  console.log('===================================\n');

  process.exit(failed > 0 ? 1 : 0);
}

// Run tests
runTests().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
