const amqp = require('amqplib');
const logger = require('../utils/logger');

class QuestionHandler {
  constructor() {
    this.connection = null;
    this.channel = null;
  }

  async connect() {
    try {
      this.connection = await amqp.connect('amqp://localhost');
      this.channel = await this.connection.createChannel();
      
      await this.channel.assertQueue('question_requests');
      await this.channel.assertQueue('question_responses');
      
      logger.info('Connected to RabbitMQ');
    } catch (error) {
      logger.error('RabbitMQ connection error', error);
    }
  }

  async handleMessages() {
    this.channel.consume('question_requests', async (msg) => {
      if (msg) {
        const request = JSON.parse(msg.content.toString());
        logger.info('Received message', { type: request.type });
        
        let response;
        switch (request.type) {
          case 'SUBMIT_QUESTION':
            response = await this.handleSubmitQuestion(request.data);
            break;
          case 'GET_QUESTIONS':
            response = await this.handleGetQuestions(request.data);
            break;
          case 'REVIEW_QUESTION':
            response = await this.handleReviewQuestion(request.data);
            break;
          default:
            response = { error: 'Unknown request type' };
        }
        
        this.channel.sendToQueue('question_responses', 
          Buffer.from(JSON.stringify({
            correlationId: request.correlationId,
            response
          }))
        );
        
        this.channel.ack(msg);
      }
    });
  }

  async handleSubmitQuestion(data) {
    // Your existing question submission logic
    // Return the result
  }

  async handleGetQuestions(data) {
    // Your existing get questions logic
    // Return the result
  }

  async handleReviewQuestion(data) {
    // Your existing review logic
    // Return the result
  }
}

module.exports = QuestionHandler;