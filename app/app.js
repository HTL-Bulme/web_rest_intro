const express = require('express');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const { Client } = require('ldapts');

const app = express();
app.use(express.json());
const version = 'v1';

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;

// LDAP related settings
const LDAP_URL = process.env.LDAP_URL;
const LDAP_BASE_DN = process.env.LDAP_BASE_DN;
const LDAP_AUTH_PASS = process.env.LDAP_AUTH_PASS;

app.get(`/api/${version}/`, (req, res) => {
  res.send('Hello World!');
});

app.post(`/api/${version}/`, (req, res) => {
  res.send('Got a POST request');
});

app.put(`/api/${version}/user`, (req, res) => {
  res.send('Got a PUT request at /user');
});

app.delete(`/api/${version}/user`, (req, res) => {
  res.send('Got a DELETE request at /user');
});

app.post(`/api/${version}/login`, async (req, res) => {
  if (!req.body) {
    return res.status(400).json({ error: 'Request body missing' });
  }
  const { username, password } = req.body;

  if (typeof username === 'undefined' || typeof password === 'undefined') {
    return res.status(400).json(
      { error: 'Username and password are required.' }
    );
  }

  const client = new Client({
    url: LDAP_URL,
  });

  try {
    const { searchEntries } = await client.search(LDAP_BASE_DN, {
      filter: `(uid=${username})`,
      scope: 'sub',
      attributes: ['mail', 'gecos'],
    });

    if (searchEntries.length === 0) {
      await client.unbind();
      return res.status(401).json({ error: 'User not found' });
    }

    const userEntry = searchEntries[0];
    console.log(`userEntry ${userEntry}`);
    const userDN = userEntry.dn;

    try {
      await client.bind(userDN, password);
      await client.unbind();

      const payload = {
        userDN,
      };
      const access_token = jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
      return res.json({
        message: 'LDAP Authentication successful',
        access_token,
        mail: userEntry.mail,
      });
    } catch (bindErr) {
      await client.unbind();
      return res.status(401).json({ error: 'Invalid user name or password', });
    }
  } catch (err) {
    try {
      await client.unbind();
    } catch (unbindError) {
      return res.status(500).json({ error: 'Internal server error.', });
    }
    return res.status(500).json({
      error: 'Authentication service failed.',
      details: err.message,
    });
  }
});

// --- Middleware to Verify JWT ---
function verifyJWT(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader?.split(' ')[1]; // Bearer <token>

  if (!token) {
    return res.status(401).json({ error: 'Access token missing' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user; // Attach decoded payload to the request object
    next();
  });
}

// --- Protected Routes ---
app.get(`/api/${version}/protected-data/`, verifyJWT, (req, res) => {

  // req.user contains the decoded JWT data (username, dn, mail, etc.)
  res.json({
    message: 'Access granted to protected route',
    user: req.user,
  });
});

app.get(`/api/${version}/weather/`, verifyJWT, (req, res) => {

  // req.user contains the decoded JWT data (username, dn, mail, etc.)
  res.json({
    weather_forecast: 'perfect weather for programming',
    user: req.user,
  });
});



app.listen(PORT, () => {
  console.log(`Example app listening on PORT ${PORT}`);
});
