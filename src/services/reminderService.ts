import { LoggingService } from './loggingService';
import { Memory } from '../models/memory';
import { config, type Config } from './configService';

export class ReminderService {
    private todoistToken: string;
    private loggingService: LoggingService;
    private readonly TODOIST_API_URL = 'https://api.todoist.com/rest/v2/tasks';
    private readonly REQUEST_TIMEOUT = 5000;

    constructor(
        todoistToken: string,
        loggingService: LoggingService,
        private readonly policy: Pick<Config, 'MEMORY_DATA_ENV' | 'ENABLE_REMINDER_DELIVERY'> = config,
    ) {
        this.todoistToken = todoistToken.trim();
        this.loggingService = loggingService;
    }

    /**
     * Creates a task in Todoist with the memory content.
     * Errors are logged but do not block execution.
     */
    async createTask(memory: Memory): Promise<void> {
        this.loggingService.trace('[ReminderService.createTask] Called');

        if (this.policy.MEMORY_DATA_ENV !== 'production' || !this.policy.ENABLE_REMINDER_DELIVERY
            || !this.todoistToken || /^your[_-]/i.test(this.todoistToken)) {
            return;
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.REQUEST_TIMEOUT);

        try {
            const payload = {
                content: memory.Content
            };


            const response = await fetch(this.TODOIST_API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.todoistToken}`
                },
                body: JSON.stringify(payload),
                signal: controller.signal
            });

            if (!response.ok) {
                this.loggingService.error(`[ReminderService.createTask] Todoist returned status ${response.status}`);
                return;
            }

            this.loggingService.log('[ReminderService.createTask] Created Todoist task');

        } catch (error) {
            // Log error but don't throw - we don't want to block memory storage
            if (error instanceof Error && error.name === 'AbortError') {
                this.loggingService.error(`[ReminderService.createTask] Request timeout after ${this.REQUEST_TIMEOUT}ms`);
            } else {
                this.loggingService.error('[ReminderService.createTask] Request failed');
            }
        } finally {
            clearTimeout(timeoutId);
        }
    }
}
