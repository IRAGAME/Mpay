const axios = require('axios');
const env = require('../config/env');

class BlinkService {
  constructor() {
    this.apiKey = env.blink.apiKey;
    this.walletId = env.blink.walletId;
    this.baseURL = `${env.blink.url}/graphql`;
  }

  async _request(query, variables = {}, useApiKey = true) {
    const headers = { 'Content-Type': 'application/json' };
    if (useApiKey) headers['X-API-KEY'] = this.apiKey;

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
        expiresIn: 30,
      },
    });

    const inv = data.lnInvoiceCreateOnBehalfOfRecipient.invoice;
    return {
      paymentRequest: inv.paymentRequest,
      paymentHash: inv.paymentHash,
      paymentSecret: inv.paymentSecret,
      satoshis: parseInt(inv.satoshis),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    };
  }

  async createUSDInvoice(amountCents, description = 'Flashcard deposit') {
    const query = `
      mutation LnUsdInvoiceCreateOnBehalfOfRecipient($input: LnUsdInvoiceCreateOnBehalfOfRecipientInput!) {
        lnUsdInvoiceCreateOnBehalfOfRecipient(input: $input) {
          invoice {
            paymentRequest
            paymentHash
            satoshis
          }
        }
      }
    `;

    const data = await this._request(query, {
      input: {
        recipientWalletId: this.walletId,
        amount: amountCents.toString(),
        memo: description,
        expiresIn: 5,
      },
    });

    const inv = data.lnUsdInvoiceCreateOnBehalfOfRecipient.invoice;
    return {
      paymentRequest: inv.paymentRequest,
      paymentHash: inv.paymentHash,
      satoshis: parseInt(inv.satoshis),
      expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    };
  }

  async checkPayment(paymentIdentifier) {
    const query = `
      query LnInvoicePaymentStatus($input: LnInvoicePaymentStatusInput!) {
        lnInvoicePaymentStatus(input: $input) {
          status
          paymentHash
          preImage
          confirmedAt
          amount
        }
      }
    `;

    const isHash = !paymentIdentifier.startsWith('lnbc');
    try {
      const data = await this._request(query, {
        input: {
          paymentRequest: isHash ? '' : paymentIdentifier,
          paymentHash: isHash ? paymentIdentifier : '',
        },
      });
      return data.lnInvoicePaymentStatus;
    } catch (err) {
      return { status: 'UNPAID', paymentHash: paymentIdentifier };
    }
  }

  async payInvoice(paymentRequest, amountSats) {
    const query = `
      mutation LnNoAmountInvoicePaymentSend($input: LnNoAmountInvoicePaymentInput!) {
        lnNoAmountInvoicePaymentSend(input: $input) {
          status
          errors {
            message
          }
        }
      }
    `;

    const data = await this._request(query, {
      input: {
        walletId: this.walletId,
        paymentRequest,
        amount: parseInt(amountSats),
      },
    });

    const result = data.lnNoAmountInvoicePaymentSend;
    if (result.errors && result.errors.length > 0) {
      throw new Error(result.errors[0].message);
    }

    return { status: result.status, paymentHash: null };
  }

  async payLightningInvoice(paymentRequest, walletId, apiKey) {
    const query = `
      mutation LnInvoicePaymentSend($input: LnInvoicePaymentInput!) {
        lnInvoicePaymentSend(input: $input) {
          status
          errors {
            message
          }
        }
      }
    `;

    try {
      const response = await axios({
        method: 'post',
        url: this.baseURL,
        headers: {
          'Content-Type': 'application/json',
          'X-API-KEY': apiKey,
        },
        data: {
          query,
          variables: {
            input: {
              walletId: walletId.toString(),
              paymentRequest: paymentRequest.toString(),
            },
          },
        },
      });

      if (response.status === 401) return { error: '401: Invalid API key' };
      if (response.data.errors) return { error: response.data.errors[0]?.message };

      return response.data.data.lnInvoicePaymentSend;
    } catch (err) {
      if (err.response?.status === 401) return { error: '401: Invalid API key' };
      return { error: err.message, details: err.response?.data || null };
    }
  }

  async sendToLightningAddress(lnAddress, amountSats, walletId, apiKey) {
    const query = `
      mutation LnAddressPaymentSend($input: LnAddressPaymentSendInput!) {
        lnAddressPaymentSend(input: $input) {
          status
          errors {
            message
          }
        }
      }
    `;

    const data = await this._request(query, {
      input: {
        walletId: walletId.toString(),
        lnAddress: lnAddress.toString(),
        amount: parseInt(amountSats),
      },
    }, false);

    if (data.lnAddressPaymentSend.errors?.length) {
      throw new Error(data.lnAddressPaymentSend.errors[0].message);
    }
    return data.lnAddressPaymentSend;
  }

  async payLnUrl(lnUrl, amountSats, walletId, apiKey) {
    const query = `
      mutation LnUrlPaySend($input: LnUrlPaySendInput!) {
        lnUrlPaySend(input: $input) {
          status
          errors {
            message
          }
        }
      }
    `;

    try {
      const response = await axios({
        method: 'post',
        url: this.baseURL,
        headers: {
          'Content-Type': 'application/json',
          'X-API-KEY': apiKey,
        },
        data: {
          query,
          variables: {
            input: {
              walletId: walletId.toString(),
              lnurlOrAddress: lnUrl.toString(),
              amount: parseInt(amountSats),
            },
          },
        },
      });

      if (response.status === 401) return { error: '401: Invalid API key' };
      if (response.data.errors) return { error: response.data.errors[0]?.message };

      return response.data.data.lnUrlPaySend;
    } catch (err) {
      if (err.response?.status === 401) return { error: '401: Invalid API key' };
      return { error: err.message, details: err.response?.data || null };
    }
  }

  async payLightning(destination, amountSats, walletId, apiKey) {
    if (destination.includes('@')) {
      return this.sendToLightningAddress(destination, amountSats, walletId, apiKey);
    }
    if (destination.toLowerCase().startsWith('lnbc')) {
      return this.payLightningInvoice(destination, walletId, apiKey);
    }
    if (destination.toLowerCase().startsWith('lnurl')) {
      return this.payLnUrl(destination, amountSats, walletId, apiKey);
    }
    return { error: 'Invalid destination format' };
  }

  async getWalletBalance() {
    const query = `
      query Me {
        me {
          defaultAccount {
            wallets {
              id
              walletCurrency
              balance
            }
          }
        }
      }
    `;

    const data = await this._request(query);
    const wallets = data.me.defaultAccount.wallets;
    return wallets.find((w) => w.id === this.walletId) || wallets[0] || null;
  }

  async getWalletInfo() {
    const data = await this._request(`
      query GetWalletsBalance {
        me {
          defaultAccount {
            wallets {
              id
              walletCurrency
              balance
            }
          }
        }
      }
    `);

    const wallets = data.me.defaultAccount.wallets;
    const result = { BTC: { id: null, balance: 0 }, USD: { id: null, balance: 0 } };
    wallets.forEach((w) => {
      result[w.walletCurrency] = { id: w.id, balance: w.balance };
    });
    return result;
  }

  async getAccountDefaultWallet(username) {
    const query = `
      query AccountDefaultWallet($username: Username!) {
        accountDefaultWallet(username: $username) {
          id
          currency
        }
      }
    `;

    try {
      const response = await axios({
        method: 'post',
        url: this.baseURL,
        headers: { 'Content-Type': 'application/json' },
        data: { query, variables: { username } },
      });
      return response.data.data?.accountDefaultWallet || null;
    } catch {
      return null;
    }
  }

  async getInvoiceAmount(paymentRequest) {
    const query = `
      query GetInvoiceAmount($paymentRequest: LnPaymentRequest!) {
        invoiceByPaymentRequest(paymentRequest: $paymentRequest) {
          paymentRequest
          satoshis
          paymentStatus
        }
      }
    `;

    const data = await this._request(query, { paymentRequest });
    return data.invoiceByPaymentRequest;
  }
}

module.exports = new BlinkService();
