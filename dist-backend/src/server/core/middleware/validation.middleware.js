import { ZodError } from 'zod';
import { logger } from '../logger/index.js';
export const validate = (schema) => async (req, res, next) => {
    try {
        const validated = await schema.parseAsync({
            body: req.body,
            query: req.query,
            params: req.params,
        });
        // Replace req data with validated data
        req.body = validated.body;
        req.query = validated.query;
        req.params = validated.params;
        return next();
    }
    catch (error) {
        if (error instanceof ZodError) {
            logger.warn({ errors: error.issues, path: req.path }, 'Request validation failed');
            return res.status(400).json({
                error: {
                    message: 'Dữ liệu không hợp lệ',
                    details: error.issues.map((e) => ({ path: e.path, message: e.message })),
                    code: 'VALIDATION_ERROR'
                }
            });
        }
        return next(error);
    }
};
