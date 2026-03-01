# Testing Guide for Lost & Found System

## Quick Start

### 1. Start the Server
```bash
cd "/home/hakdog/Code/Software Quality"
npm start
# Server runs on http://localhost:3000
```

### 2. Access the Web UI
Open browser to: **http://localhost:3000**

---

## Testing via Web UI (Easiest)

### Test Scenario 1: User Registration & Login (TC1)
1. Click **Register** link
2. Create account:
   - Username: `student1`
   - Password: `pass123`
3. Click **Register**
4. Return to Login, enter credentials
5. ✅ Should see **User Dashboard**

### Test Scenario 2: Submit Lost/Found Report (TC4)
1. On Dashboard, click **Submit Lost/Found Report**
2. Fill form:
   - Type: `lost`
   - Category: `wallet`
   - Description: `brown leather wallet with ID`
   - Location: `library 2nd floor`
   - Date/Time: (today's date/time)
3. Click **Submit**
4. ✅ Should show "Report submitted" confirmation

### Test Scenario 3: Admin Approval Flow (TC7-TC8)
**Create Admin Account:**
```bash
# In new terminal while server running:
curl -X POST http://localhost:3000/api/register \
  -H "Content-Type: application/json" \
  -d '{"username":"admin1","password":"adminpass","role":"admin"}'
```

1. Open new browser tab/window (or logout current user)
2. Log in with admin credentials (`admin1` / `adminpass`)
3. ✅ Should see **Admin Panel** (not User Dashboard)
4. Click **Pending Reports**
5. See the report from Test Scenario 2
6. Click **Approve** button
7. ✅ Report status changes from "pending" → "approved"

### Test Scenario 4: View Verified Listings (TC9)
1. Log out admin
2. Log in as `student1` (the original user)
3. Click **View Verified Listings**
4. ✅ Should see the approved report with "wallet" details
5. Try filters:
   - Type search box, enter part of description
   - Filter by category/location to narrow results

### Test Scenario 5: Submit Claim Request (TC10-TC11)
1. Still logged in as `student1`
2. On **Verified Listings**, click **Claim** button on the wallet report
3. ✅ Claim form pre-fills report ID
4. Enter **Proof of ownership**: `I have receipt from purchase`
5. Click **Submit Claim**
6. ✅ Message: "Claim submitted"

### Test Scenario 6: Admin Reviews & Approves Claim (TC13)
1. Log out, log in as `admin1`
2. Admin Panel → click **Pending Claims**
3. See the pending claim with proof text
4. Click **Approve** button
5. ✅ Claim moves to "approved" state, report marked as "claimed"

### Test Scenario 7: User Tracks Claim Status (TC15)
1. Log out, log in as `student1`
2. Dashboard → **Track Claim Status**
3. ✅ Shows submitted claim with current status: `approved`

### Test Scenario 8: Admin Views Logs (TC19-TC20)
1. Log in as `admin1`
2. Admin Panel → **View Logs**
3. ✅ Shows all admin actions:
   - "approved report X"
   - "approved claim Y"
   - etc.

### Test Scenario 9: Logout (TC18)
1. Click **Logout** button
2. ✅ Redirected to login page
3. Attempt to access dashboard URL directly
4. ✅ Redirected back to login (session terminated)

---

## Testing via API (for Advanced Testing)

### Setup: Get Tokens
```bash
# Create & login user
curl -X POST http://localhost:3000/api/register \
  -H "Content-Type: application/json" \
  -d '{"username":"user2","password":"pass456"}'

# Get user token
USER_TOKEN=$(curl -s -X POST http://localhost:3000/api/login \
  -H "Content-Type: application/json" \
  -d '{"username":"user2","password":"pass456"}' | jq -r .token)

# Get admin token
ADMIN_TOKEN=$(curl -s -X POST http://localhost:3000/api/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin1","password":"adminpass"}' | jq -r .token)

echo "User token: $USER_TOKEN"
echo "Admin token: $ADMIN_TOKEN"
```

### Test: Create Report (TC4)
```bash
curl -X POST http://localhost:3000/api/reports \
  -H "Authorization: Bearer $USER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "found",
    "category": "keys",
    "description": "car keys with blue keychain",
    "location": "parking lot A"
  }'
# Response: {"id": 2}
```

### Test: Get Pending Reports (Admin) (TC7)
```bash
curl -X GET http://localhost:3000/api/admin/reports/pending \
  -H "Authorization: Bearer $ADMIN_TOKEN"
# Response: [{"id":2,"type":"found","status":"pending",...}]
```

### Test: Approve Report (TC7)
```bash
curl -X POST http://localhost:3000/api/admin/reports/2/approve \
  -H "Authorization: Bearer $ADMIN_TOKEN"
# Response: {"ok":true}
```

### Test: View Verified Listings (TC9)
```bash
curl http://localhost:3000/api/reports/verified
# Response: [{"id":2,"type":"found","status":"approved",...}]

# With filters:
curl "http://localhost:3000/api/reports/verified?search=keychain&location=parking"
```

### Test: Submit Claim (TC11)
```bash
curl -X POST http://localhost:3000/api/claims \
  -H "Authorization: Bearer $USER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "report_id": 2,
    "proof": "my driver license matches the key fob design"
  }'
# Response: {"id": 1}
```

### Test: Get Pending Claims (Admin)
```bash
curl http://localhost:3000/api/admin/claims/pending \
  -H "Authorization: Bearer $ADMIN_TOKEN"
# Response: [{"id":1,"report_id":2,"proof":"...","status":"pending"}]
```

### Test: Approve Claim (TC13)
```bash
curl -X POST http://localhost:3000/api/admin/claims/1/approve \
  -H "Authorization: Bearer $ADMIN_TOKEN"
# Response: {"ok":true}
# Note: this also marks the report as "claimed"
```

### Test: Reject Claim (TC14)
```bash
curl -X POST http://localhost:3000/api/admin/claims/1/reject \
  -H "Authorization: Bearer $ADMIN_TOKEN"
# Response: {"ok":true}
```

### Test: View Logs (TC20)
```bash
curl http://localhost:3000/api/admin/logs \
  -H "Authorization: Bearer $ADMIN_TOKEN"
# Response: [{"id":1,"admin_id":2,"action":"approved report 2","created_at":"..."}]
```

### Test: Authorization Failures
```bash
# Try to access admin route as regular user (should fail)
curl http://localhost:3000/api/admin/reports/pending \
  -H "Authorization: Bearer $USER_TOKEN"
# Response: {"error":"admin only"} with 403 status

# Try without token (should fail)
curl http://localhost:3000/api/admin/reports/pending
# Response: {"error":"missing token"} with 401 status
```

---

## Database Inspection

### View database contents directly
```bash
# Install sqlite3 CLI if needed
# Then:
sqlite3 data/lostfound.db

# Inside sqlite prompt:
.tables                    # list tables
SELECT * FROM users;       
SELECT * FROM reports;
SELECT * FROM claims;
SELECT * FROM logs;
.quit
```

---

## Checklist: All Test Cases

- [ ] TC1: Login with valid credentials → Dashboard loads
- [ ] TC2: Login with invalid credentials → Error message shown
- [ ] TC3: Admin login → Admin panel instead of user dashboard
- [ ] TC4: Submit report with all fields → Report status = pending
- [ ] TC5: Submit report with missing fields → Validation error
- [ ] TC6: Submit report missing required field → Error prevents submission
- [ ] TC7: Admin approves pending report → Status changes to approved
- [ ] TC8: Admin rejects pending report → Status changes to rejected
- [ ] TC9: Verified listings with filters → Only approved items shown
- [ ] TC10: Click claim on verified item → Claim form opens with pre-filled report ID
- [ ] TC11: Submit claim with valid proof → Claim status = pending
- [ ] TC12: Submit claim without proof → Validation error
- [ ] TC13: Admin approves claim → Claim approved, report marked claimed
- [ ] TC14: Admin rejects claim → Claim rejected
- [ ] TC15: User views claim status → Current status displayed
- [ ] TC16: Admin archives resolved case → Report status = archived
- [ ] TC17: Non-admin accesses admin URL → Blocked or redirected
- [ ] TC18: Logout → Token cleared, pages redirect to login
- [ ] TC19: Admin approves/rejects items → Action logged
- [ ] TC20: Admin views logs → Summary of all actions shown

---

## Quick Troubleshooting

**Problem:** Server won't start
- *Solution:* Kill any process on port 3000: `lsof -ti:3000 | xargs kill -9`

**Problem:** Pages show 404 errors
- *Solution:* Restart server: `npm start`

**Problem:** Token errors on API calls
- *Solution:* Re-generate tokens; old ones may have expired after server restart

**Problem:** Database errors
- *Solution:* Reset: `npm run initdb` (will wipe data, starts fresh)

---

## Performance Check

All endpoints should respond in **< 100ms** for normal operations.
Check with:
```bash
curl -w "Time: %{time_total}s\n" http://localhost:3000/api/reports/verified
```
