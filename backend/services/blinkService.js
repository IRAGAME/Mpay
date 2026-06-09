const axios = require('axios');
const env = require('../config/env');

class BlinkService {
  constructor() {
    this.apiKey = env.blink.apiKey;
    this.walletId = env.blink.walletId;
    this.baseURL = `${env.blink.url}/graphql`;
    this.wsURL = `wss://ws.blink.sv/graphql`;
  }

  async _request(query, variables = {}, useApiKey = true) {
    const headers = { 'Content-Type': 'application/json' };
    if (useApiKey && this.apiKey) headers['X-API-KEY'] = this.apiKey;

    try {
      const response = await axios({
        method: 'post',
        url: this.baseURL,
        headers,
        data: { query, variables },
        timeout: 30000,
      });

      if (response.data.errors) {
        const msg = response.data.errors[0]?.message || 'Blink API error';
        throw new Error(msg);
      }

      return response.data.data;
    } catch (err) {
      if (err.response?.status === 401) {
        throw new Error('Blink API: invalid or missing API key');
      }
      throw err;
    }
  }

  async createInvoice(amountMsats, description = 'Flashcard deposit') {
    const query = `
      mutation LnInvoiceCreateOnBehalfOfRecipient($input: LnInvoiceCreateOnBehalfOfRecipientInput!) {
        lnInvoiceCreateOnBehalfOfRecipient(input: $input) {
          invoice {
            paymentRequest
            paymentHash
            paymentSecret
            satoshis
          }
        }
      }
    `;

    const data = await this._request(query, {
      input: {
        recipientWalletId: this.walletId,
        amount: Math.floor(amountMsats / 1000).toString(),
        memo: description,
        expiresIn: 15,
      },
    }, false);

    const inv = data.lnInvoiceCreateOnBehalfOfRecipient.invoice;
    return {
      paymentRequest: inv.paymentRequest,
      paymentHash: inv.paymentHash,
      paymentSecret: inv.paymentSecret,
      satoshis: parseInt(inv.satoshis),
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    };
  }

  async checkPayment(paymentRequest) {
    const query = `
      query LnInvoicePaymentStatus($input: LnInvoicePaymentStatusInput!) {
        lnInvoicePaymentStatus(input: $input) {
          status
          paymentHash
        }
      }
    `;

    try {
      const data = await this._request(query, {
        input: { paymentRequest },
      }, false);
      return data.lnInvoicePaymentStatus;
    } catch (err) {
      return { status: 'UNPAID', paymentHash: '' };
    }
  }

}

module.exports = new BlinkService();
