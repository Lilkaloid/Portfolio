import { getCollection } from 'astro:content';
import { site } from '../config/site';
import { sortProjects } from './order';

/** All projects in display order. The overview and previous/next links both use this. */
export const getProjects = async () => sortProjects(await getCollection('projects'), site.projectOrder);
