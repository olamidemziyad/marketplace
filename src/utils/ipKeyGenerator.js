'use strict';

const { ipKeyGenerator: expressIpKeyGenerator } = require('express-rate-limit');

const ipKeyGenerator = (req) => expressIpKeyGenerator(req);

module.exports = { ipKeyGenerator };
