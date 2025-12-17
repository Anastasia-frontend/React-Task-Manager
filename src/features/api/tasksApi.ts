// features/api/tasksApi.ts
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

// --- Типы данных ---

/**
 * Задача в системе. Может быть на одной из стадий (стадия хранится как ID или объект)
 */
export interface Task {
  _id: string;
  title: string;
  value: string;
  creationDate?: string;     // Дата создания (ISO строка)
  expiredDate?: number;      // Срок выполнения (timestamp в мс)
  completeProgress: number;  // Прогресс выполнения от 0 до 100
  stage: string | { _id: string; name: 'ready' | 'progress' | 'review' | 'done' };
}

/**
 * Стадия задачи 
 */
export interface Stage {
  _id: string;
  name: 'ready' | 'progress' | 'review' | 'done';
  default?: boolean;  // Стадия по умолчанию для новых задач
}

// --- Вспомогательные типы ---

type ApiResponse<T> = {
  [key: string]: T[];  // Динамическое имя поля в зависимости от endpoint'а
};

// --- API конфигурация ---

export const tasksApi = createApi({
  reducerPath: 'tasksApi',  // Уникальный ключ для Redux store
  
  baseQuery: fetchBaseQuery({ 
    baseUrl: '/api/v1'  // Базовый URL нашего бэкенда
  }),
  
  // Теги для инвалидации кэша
  tagTypes: ['Task', 'Stage'],
  
  endpoints: (builder) => ({
    // --- Чтение данных ---
    getTasks: builder.query<Task[], void>({
      query: () => '/tasks',
      // Преобразуем ответ вида { tasks: [...] } в просто массив задач
      transformResponse: (response: ApiResponse<Task>) => {
        // Ищем первое поле-массив в ответе (это будут задачи)
        const key = Object.keys(response).find(k => Array.isArray(response[k]));
        return key ? response[key] : [];
      },
      // Автоматически обновляем кэш при изменении задач
      providesTags: (result) =>
        result 
          ? [...result.map(({ _id }) => ({ type: 'Task' as const, id: _id })), 'Task'] 
          : ['Task']
    }),
    
    getStages: builder.query<Stage[], void>({
      query: () => '/stages',
      // Преобразуем ответ вида { stages: [...] } в массив стадий
      transformResponse: (response: ApiResponse<Stage>) => {
        const key = Object.keys(response).find(k => Array.isArray(response[k]));
        return key ? response[key] : [];
      },
      providesTags: ['Stage']  // Кэшируем стадии
    }),
    
    // --- Изменение данных ---
    
    /**
     * Создать новую задачу
     * taskData Данные для создания задачи
     */
    createTask: builder.mutation<Task, Partial<Task>>({
      query: (taskData) => ({
        url: '/tasks',
        method: 'POST',
        body: taskData
      }),
      invalidatesTags: ['Task']  // После создания обновляем список задач
    }),
    
    /**
     * Обновить существующую задачу
     *id ID задачи
     *data Новые данные задачи
     */
    updateTask: builder.mutation<Task, { id: string; data: Partial<Task> }>({
      query: ({ id, data }) => ({
        url: `/tasks/${id}`,
        method: 'PATCH',
        body: data
      }),
      invalidatesTags: ['Task']  // После обновления обновляем список
    }),

    deleteTask: builder.mutation<void, string>({
      query: (id) => ({
        url: `/tasks/${id}`,
        method: 'DELETE'
      }),
      invalidatesTags: ['Task']  // После удаления обновляем список
    })
  })
});

// --- Экспорт хуков для использования в компонентах ---

export const {
  useGetTasksQuery,
  useGetStagesQuery,
  useCreateTaskMutation,
  useUpdateTaskMutation,
  useDeleteTaskMutation
} = tasksApi;