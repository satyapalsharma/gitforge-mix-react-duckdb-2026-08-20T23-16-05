import { Router } from 'express';
import { addTag, removeTag, setTags, getTags } from '../lib/notebooks';
import { getAuthUser } from '../middleware/auth';
import { BadRequestError, NotFoundError } from '../lib/errors';

const router = Router();

/**
 * POST /api/notebooks/:id/tags
 * Add a tag to a notebook
 * Body: { tag: string }
 */
router.post('/:id/tags', async (req, res) => {
    try {
        const user = getAuthUser(req);
        const { id } = req.params;
        const { tag } = req.body;

        if (!tag || typeof tag !== 'string') {
            throw new BadRequestError('Tag is required and must be a string');
        }

        await addTag(id, tag);
        const updatedTags = await getTags(id);

        res.json({ success: true, tags: updatedTags });
    } catch (error) {
        if (error instanceof BadRequestError || error instanceof NotFoundError) {
            res.status(error.statusCode).json({ error: error.message });
        } else {
            console.error('Error adding tag:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    }
});

/**
 * DELETE /api/notebooks/:id/tags/:tag
 * Remove a tag from a notebook
 */
router.delete('/:id/tags/:tag', async (req, res) => {
    try {
        const user = getAuthUser(req);
        const { id, tag } = req.params;

        // Decode the tag from URL encoding
        const decodedTag = decodeURIComponent(tag);

        await removeTag(id, decodedTag);
        const updatedTags = await getTags(id);

        res.json({ success: true, tags: updatedTags });
    } catch (error) {
        if (error instanceof NotFoundError) {
            res.status(error.statusCode).json({ error: error.message });
        } else {
            console.error('Error removing tag:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    }
});

/**
 * PUT /api/notebooks/:id/tags
 * Replace all tags on a notebook
 * Body: { tags: string[] }
 */
router.put('/:id/tags', async (req, res) => {
    try {
        const user = getAuthUser(req);
        const { id } = req.params;
        const { tags } = req.body;

        if (!Array.isArray(tags)) {
            throw new BadRequestError('Tags must be an array');
        }

        // Validate each tag is a string
        for (const tag of tags) {
            if (typeof tag !== 'string') {
                throw new BadRequestError('All tags must be strings');
            }
        }

        await setTags(id, tags);
        const updatedTags = await getTags(id);

        res.json({ success: true, tags: updatedTags });
    } catch (error) {
        if (error instanceof BadRequestError || error instanceof NotFoundError) {
            res.status(error.statusCode).json({ error: error.message });
        } else {
            console.error('Error setting tags:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    }
});

export default router;
