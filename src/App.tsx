import { useState } from 'react';
import { DndContext, closestCenter, type DragEndEvent, type DragStartEvent, DragOverlay } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  useGetTasksQuery,
  useGetStagesQuery,
  useCreateTaskMutation,
  useUpdateTaskMutation,
  useDeleteTaskMutation,
  type Task,
  type Stage
} from './features/api/tasksApi';
import './App.scss';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEllipsis, faPlus, faArrowUp, faArrowDown } from '@fortawesome/free-solid-svg-icons';

// Типы для сортировки
type SortableField = 'title' | 'creationDate' | 'expiredDate' | 'completeProgress';
type SortOrder = 'asc' | 'desc';
type ColumnName = 'ready' | 'progress' | 'review' | 'done';

interface ColumnSortState {
  field: SortableField | null;  // Какое поле сортируем (null = без сортировки)
  order: SortOrder;            // Порядок: по возрастанию или убыванию
}

// Карточка задачи с поддержкой drag-and-drop
function TaskCard({
  task,
  onEdit,
  onDelete
}: {
  task: Task;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  
  // Настройка drag-and-drop через @dnd-kit
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task._id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1  // Полупрозрачность при перетаскивании
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} className='task-card'>
      {/* Кнопка троеточия для контекстного меню */}
      <button
        className='dots-menu'
        onClick={(e) => {
          e.stopPropagation(); // Чтобы не срабатывал drag при клике на меню
          setMenuOpen((prev) => !prev);
        }}
      > 
        <FontAwesomeIcon icon={faEllipsis} />
      </button>

      {/* Контекстное меню (появляется при клике на троеточие) */}
      {menuOpen && (
        <div
          className='context-menu active'
          style={{ top: '40px', right: '10px' }}
          onClick={(e) => e.stopPropagation()}
        >
          <button onClick={() => { onEdit(task); setMenuOpen(false); }}>
            Редактировать
          </button>
          <button onClick={() => { onDelete(task._id); setMenuOpen(false); }}>
            Удалить
          </button>
        </div>
      )}

      {/* Основное содержимое карточки - здесь находится drag handle */}
      <div {...listeners} className='task-content' style={{ cursor: 'grab' }}>
        <div className='task-title'>{task.title || 'Без названия'}</div>
        <div className='task-desc'>{task.value || ''}</div>

        <div className='task-meta'>
          <span>Создано: {task.creationDate ? new Date(task.creationDate).toLocaleDateString('ru-RU') : '—'}</span>
          <span>Срок: {task.expiredDate ? new Date(task.expiredDate).toLocaleDateString('ru-RU') : '—'}</span>
        </div>

        <div className='progress-bar'>
          <div className='progress-fill' style={{ width: `${task.completeProgress || 0}%` }} />
        </div>
      </div>
    </div>
  );
}

// Модальное окно создания/редактирования задачи
function TaskModal({
  isOpen,
  onClose,
  task,
  stages,
  onSubmit
}: {
  isOpen: boolean;
  onClose: () => void;
  task: Task | null;  // null = создание новой задачи
  stages: Stage[] | undefined;
  onSubmit: (data: any) => void;
}) {
  const [title, setTitle] = useState(task?.title || '');
  const [description, setDescription] = useState(task?.value || '');
  const [dueDate, setDueDate] = useState(
    task?.expiredDate ? new Date(task.expiredDate).toISOString().split('T')[0] : ''
  );
  const [stageId, setStageId] = useState(task ? (typeof task.stage === 'object' ? task.stage._id : task.stage) : '');
  const [progress, setProgress] = useState(task?.completeProgress || 0);

  const columnNames = {
    ready: 'Task Ready',
    progress: 'In Progress',
    review: 'Needs Review',
    done: 'Done'
  };

  const stageOptions = stages || [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !description || !stageId) {
      alert('Заполните все обязательные поля!');
      return;
    }

    const data = {
      ...(task && { id: task._id }),  // Добавляем ID только при редактировании
      title,
      value: description,
      expiredDate: dueDate ? new Date(dueDate).getTime() : undefined,
      stage: stageId,
      completeProgress: progress
    };

    onSubmit(data);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className='modal active' onClick={onClose}>
      <div className='modal-content' onClick={(e) => e.stopPropagation()}>
        <h3>{task ? 'Редактировать задание' : 'Создать задание'}</h3>
        <form onSubmit={handleSubmit}>
          <input placeholder='Наименование' value={title} onChange={(e) => setTitle(e.target.value)} required />
          <textarea placeholder='Текст задания' value={description} onChange={(e) => setDescription(e.target.value)} required />
          <input type='date' value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          <select value={stageId} onChange={(e) => setStageId(e.target.value)} required>
            <option value='' disabled>Выберите стадию</option>
            {stageOptions.map((stage) => (
              <option key={stage._id} value={stage._id}>
                {columnNames[stage.name]}
              </option>
            ))}
          </select>

          <div className='progress-group'>
            <label>Прогресс: <span>{progress}</span>%</label>
            <input type='range' min='0' max='100' value={progress} onChange={(e) => setProgress(Number(e.target.value))} />
          </div>

          <div className='modal-actions'>
            <button type='submit' className='btn-save'>
              {task ? 'Обновить' : 'Создать'}
            </button>
            <button type='button' className='btn-cancel' onClick={onClose}>
              Отмена
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Модальное окно подтверждения удаления
function DeleteModal({ isOpen, onClose, onConfirm }: { isOpen: boolean; onClose: () => void; onConfirm: () => void }) {
  if (!isOpen) return null;

  return (
    <div className='modal active' onClick={onClose}>
      <div className='modal-content' onClick={(e) => e.stopPropagation()}>
        <h3>Удалить задачу</h3>
        <p>Вы уверены, что хотите удалить эту задачу?</p>
        <div className='modal-actions'>
          <button className='btn-delete' onClick={onConfirm}>Удалить</button>
          <button className='btn-cancel' onClick={onClose}>Отмена</button>
        </div>
      </div>
    </div>
  );
}

// Обёртка для колонки с поддержкой drop (принятия перетаскиваемых элементов)
import { useDroppable } from '@dnd-kit/core';

function DroppableColumn({ id, children }: { id: string; children: React.ReactNode }) {
  const { setNodeRef } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className='column' id={id}>
      {children}
    </div>
  );
}

// Главный компонент приложения
export default function App() {
  // Загрузка данных через RTK Query
  const { data: tasks = [], isLoading: tasksLoading, refetch: refetchTasks } = useGetTasksQuery();
  const { data: stages = [], isLoading: stagesLoading } = useGetStagesQuery();
  const [createTask] = useCreateTaskMutation();
  const [updateTask] = useUpdateTaskMutation();
  const [deleteTask] = useDeleteTaskMutation();

  // Состояния для модальных окон
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [currentTask, setCurrentTask] = useState<Task | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  
  // Состояние для сортировки в каждой колонке
  const [sortState, setSortState] = useState<Record<ColumnName, ColumnSortState>>({
    ready: { field: null, order: 'asc' },
    progress: { field: null, order: 'asc' },
    review: { field: null, order: 'asc' },
    done: { field: null, order: 'asc' }
  });
  
  // Какое меню сортировки сейчас открыто
  const [openSortMenu, setOpenSortMenu] = useState<ColumnName | null>(null);

  const columns: ColumnName[] = ['ready', 'progress', 'review', 'done'];
  const columnNames = {
    ready: 'Task Ready',
    progress: 'In Progress',
    review: 'Needs Review',
    done: 'Done'
  };

  // Вспомогательная функция: получаем имя стадии из объекта
  const getStageName = (stage: string | { _id: string; name: string }): string => {
    return typeof stage === 'object' ? stage.name : stage;
  };

  // Обработчики для задач
  const handleAddTask = () => {
    setCurrentTask(null);
    setIsModalOpen(true);
  };

  const handleEditTask = (task: Task) => {
    setCurrentTask(task);
    setIsModalOpen(true);
  };

  const handleDeleteTask = (id: string) => {
    setTaskToDelete(id);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!taskToDelete) return;
    await deleteTask(taskToDelete);
    setIsDeleteModalOpen(false);
    setTaskToDelete(null);
    refetchTasks();
  };

  const handleSubmit = async (data: any) => {
    if (data.id) {
      await updateTask({ id: data.id, data });
    } else {
      await createTask(data);
    }
    setIsModalOpen(false);
    refetchTasks();
  };

  // Обработчики drag-and-drop
  const handleDragStart = (event: DragStartEvent) => setActiveId(event.active.id as string);

  const handleDragEnd = async ({ active, over }: DragEndEvent) => {
    if (!over) return;

    const taskId = active.id as string;
    let overId = over.id as string;

    // Если перетащили на другую карточку, берём её колонку
    const overTask = tasks.find((t) => t._id === overId);
    if (overTask) {
      overId = getStageName(overTask.stage);
    }

    // Находим стадию по имени колонки
    const newStage = stages.find((s) => s.name === overId);
    if (!newStage) return;

    // Обновляем задачу на сервере
    await updateTask({
      id: taskId,
      data: { stage: newStage._id }
    });

    refetchTasks();
  };

  // Обработчик сортировки
  const handleSortClick = (column: ColumnName, field: SortableField) => {
    setSortState(prev => ({
      ...prev,
      [column]: {
        field,
        // Если уже сортируем по этому полю - меняем направление, иначе ставим 'asc'
        order: prev[column].field === field 
          ? (prev[column].order === 'asc' ? 'desc' : 'asc') 
          : 'asc'
      }
    }));
    setOpenSortMenu(null); // Закрываем меню после выбора
  };

  // Функция для получения отсортированных задач колонки
  const getSortedTasksForColumn = (column: ColumnName): Task[] => {
    // Фильтруем задачи по колонке
    const filteredTasks = tasks.filter((task) => getStageName(task.stage) === column);
    
    const currentSort = sortState[column];
    
    // Если сортировка не выбрана, возвращаем как есть
    if (!currentSort.field) {
      return filteredTasks;
    }
    
    // Применяем сортировку
    return [...filteredTasks].sort((a, b) => {
      let valueA, valueB;
      
      // Получаем значения для сравнения в зависимости от выбранного поля
      switch (currentSort.field) {
        case 'title':
          valueA = (a.title || '').toLowerCase();
          valueB = (b.title || '').toLowerCase();
          break;
        case 'creationDate':
          valueA = a.creationDate ? new Date(a.creationDate).getTime() : 0;
          valueB = b.creationDate ? new Date(b.creationDate).getTime() : 0;
          break;
        case 'expiredDate':
          valueA = a.expiredDate ? new Date(a.expiredDate).getTime() : 0;
          valueB = b.expiredDate ? new Date(b.expiredDate).getTime() : 0;
          break;
        case 'completeProgress':
          valueA = a.completeProgress || 0;
          valueB = b.completeProgress || 0;
          break;
        default:
          return 0;
      }
      
      // Сравниваем в зависимости от направления сортировки
      if (currentSort.order === 'asc') {
        return valueA < valueB ? -1 : valueA > valueB ? 1 : 0;
      } else {
        return valueA > valueB ? -1 : valueA < valueB ? 1 : 0;
      }
    });
  };

  // Вспомогательные функции для отображения сортировки
  const getSortIcon = (column: ColumnName, field: SortableField) => {
    const currentSort = sortState[column];
    if (currentSort.field !== field) return null;
    
    return currentSort.order === 'asc' 
      ? <FontAwesomeIcon icon={faArrowUp} style={{ marginLeft: '5px', fontSize: '10px' }} />
      : <FontAwesomeIcon icon={faArrowDown} style={{ marginLeft: '5px', fontSize: '10px' }} />;
  };

  const getSortButtonText = (field: SortableField) => {
    switch (field) {
      case 'title': return 'По названию';
      case 'creationDate': return 'По дате создания';
      case 'expiredDate': return 'По сроку';
      case 'completeProgress': return 'По прогрессу';
      default: return '';
    }
  };

  // Расчёт общего прогресса
  const total = tasks.length;
  const done = tasks.filter((t) => getStageName(t.stage) === 'done').length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  const activeTask = activeId ? tasks.find((t) => t._id === activeId) : null;

  // Пока загружаем данные - показываем индикатор загрузки
  if (tasksLoading || stagesLoading) return <div className='app'>Загрузка...</div>;

  return (
    <>
      <div className='app'>
        <header className='header'>
          <h1>Task Manager</h1>
          <button className='add-btn' onClick={handleAddTask}>
            <FontAwesomeIcon icon={faPlus} />
          </button>
        </header>

        <DndContext collisionDetection={closestCenter} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          <div className='columns'>
            {columns.map((column) => {
              // Получаем отсортированные задачи для этой колонки
              const columnTasks = getSortedTasksForColumn(column);
              
              return (
                <DroppableColumn key={column} id={column}>
                  <div className='column-header'>
                    <h2>{columnNames[column]}</h2>
                    <div className='sort-dropdown'>
                      {/* Кнопка для открытия меню сортировки */}
                      <button 
                        className='column-menu'
                        onClick={() => setOpenSortMenu(openSortMenu === column ? null : column)}
                      >
                        <FontAwesomeIcon icon={faEllipsis} />
                      </button>
                      
                      {/* Меню сортировки (показывается только для активной колонки) */}
                      <div className={`sort-menu ${openSortMenu === column ? 'active' : ''}`}>
                        {(['title', 'creationDate', 'expiredDate', 'completeProgress'] as SortableField[]).map((field) => (
                          <button 
                            key={field}
                            className={`sort-item ${sortState[column].field === field ? 'active' : ''}`}
                            onClick={() => handleSortClick(column, field)}
                          >
                            {getSortButtonText(field)}
                            {getSortIcon(column, field)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className='tasks-container'>
                    <SortableContext
                      items={columnTasks.map((t) => t._id)}
                      strategy={verticalListSortingStrategy}
                    >
                      {columnTasks.map((task) => (
                        <TaskCard
                          key={task._id}
                          task={task}
                          onEdit={handleEditTask}
                          onDelete={handleDeleteTask}
                        />
                      ))}
                    </SortableContext>

                    {columnTasks.length === 0 && (
                      <div className='no-tasks'>Нет задач</div>
                    )}
                  </div>
                </DroppableColumn>
              );
            })}
          </div>

          {/* Overlay при перетаскивании карточки */}
          <DragOverlay>
            {activeTask && (
              <div className='task-card dragging'>
                <div className='task-title'>{activeTask.title}</div>
              </div>
            )}
          </DragOverlay>
        </DndContext>

        {/* Панель общего прогресса */}
        <div className='overall-progress'>
          <div className='progress-header'>
            <span>Task Progress</span>
            <span id='progress-percent'>{percent}%</span>
          </div>
          <div className='progress-bar-big'>
            <div id='progress-fill' style={{ width: `${percent}%` }} />
          </div>
          <div className='progress-counter'>
            Выполнено: <strong>{done}</strong> из <strong>{total}</strong>
          </div>
        </div>
      </div>

      {/* Модальные окна */}
      <TaskModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        task={currentTask}
        stages={stages}
        onSubmit={handleSubmit}
      />
      <DeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={confirmDelete}
      />
    </>
  );
}