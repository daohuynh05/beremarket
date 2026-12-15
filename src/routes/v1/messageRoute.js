import express from 'express'
import { messageController } from '~/controllers/messageController'
import { authMiddleware } from '~/middlewares/authMiddleware'
import { messageValidation } from '~/validations/messageValidation'

const Router = express.Router()

Router.use(authMiddleware.isAuthorized)

Router.route('/conversations').get(messageController.getConversations)
Router.route('/find-or-create').post(messageController.findOrCreateConversation)
Router.route('/read/:otherUserId').patch(messageController.markConversationRead)
Router.route('/:otherUserId').get(messageController.getMessages)
Router.route('/').post(
  messageValidation.sendMessage,
  messageController.sendMessage
)

export const messageRoute = Router
