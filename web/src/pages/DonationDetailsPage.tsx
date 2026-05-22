import { Anchor, Button, Card, Group, Image, NumberInput, Select, Stack, Text, TextInput, Title } from '@mantine/core';
import { zodResolver } from '@hookform/resolvers/zod';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { useParams } from 'react-router-dom';
import { z } from 'zod';
import { apiClient, resolveAssetUrl } from '../api/apiClient';
import { useAuth } from '../auth/AuthContext';
import { EmptyState, ErrorState, LoadingState } from '../components/PageState';
import { getCampaign } from '../features/donations/api';
import { formatDonationStatus } from '../utils/labels';

const pledgeSchema = z.object({
  needId: z.string().min(1, 'Выберите нужду'),
  quantity: z.number().int().positive(),
  comment: z.string().max(500).optional(),
});

type PledgeForm = z.infer<typeof pledgeSchema>;

export function DonationDetailsPage() {
  const { isAuthenticated, hasAnyRole } = useAuth();
  const canPledge = isAuthenticated && hasAnyRole('Volunteer');
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['campaign', id], queryFn: () => getCampaign(id), enabled: Boolean(id) });
  const form = useForm<PledgeForm>({
    resolver: zodResolver(pledgeSchema),
    defaultValues: { needId: '', quantity: 1, comment: '' },
  });

  const pledgeMutation = useMutation({
    mutationFn: async (values: PledgeForm) => {
      await apiClient.post(`/api/v1/donations/needs/${values.needId}/pledge`, {
        quantity: values.quantity,
        deliveryDate: new Date().toISOString().slice(0, 10),
        comment: values.comment || null,
      });
    },
    onSuccess: async () => {
      notifications.show({ color: 'green', message: 'Намерение помощи отправлено' });
      form.reset({ needId: '', quantity: 1, comment: '' });
      await queryClient.invalidateQueries({ queryKey: ['campaign', id] });
    },
    onError: () => notifications.show({ color: 'red', message: 'Не удалось отправить намерение' }),
  });

  if (query.isLoading) return <LoadingState />;
  if (query.isError) return <ErrorState message="Не удалось загрузить кампанию" />;
  if (!query.data) return <EmptyState title="Кампания не найдена" />;

  const campaign = query.data.campaign;
  const needs = query.data.needs ?? [];
  const campaignType = String(campaign.campaignType ?? '').toLowerCase();
  const isMoneyOnly = campaignType === '1' || campaignType === 'money';
  const hasMoney = campaignType.includes('money') || campaignType === '3' || campaignType === 'mixed';
  const hasInKind = !isMoneyOnly;

  const needOptions = needs
    .filter((need) => need.currentQuantity < need.requiredQuantity)
    .map((need) => ({
      value: need.id,
      label: `${need.name} (собрано ${need.currentQuantity}/${need.requiredQuantity})`,
    }));

  return (
    <Stack>
      <Title order={2}>{campaign.title}</Title>
      <Card withBorder>
        <Image
          src={resolveAssetUrl(campaign.coverImageObjectKey)}
          h={220}
          radius="md"
          mb="sm"
          fallbackSrc="https://placehold.co/960x540?text=Пожертвование"
        />
        <Group gap="xs">
          <Text fw={500}>Статус:</Text>
          <Text>{formatDonationStatus(campaign.status)}</Text>
        </Group>
        <Text mt="sm">{campaign.description}</Text>
        {hasMoney && (
          <Stack gap={4} mt="md">
            <Text fw={600}>Денежная помощь</Text>
            {campaign.externalMoneyUrl && (
              <Anchor href={campaign.externalMoneyUrl} target="_blank" rel="noreferrer">
                Перейти к оплате
              </Anchor>
            )}
            {campaign.paymentDetails && <Text size="sm">{campaign.paymentDetails}</Text>}
          </Stack>
        )}
      </Card>

      {hasInKind && needs.length > 0 && canPledge && (
        <Card withBorder component="form" onSubmit={form.handleSubmit((values) => pledgeMutation.mutate(values))}>
          <Stack>
            <Text fw={600}>Оставить намерение помочь (вещами)</Text>
            <Controller
              control={form.control}
              name="needId"
              render={({ field, fieldState }) => (
                <Select
                  label="Нужда"
                  value={field.value}
                  onChange={(value) => field.onChange(value ?? '')}
                  data={needOptions}
                  error={fieldState.error?.message}
                  placeholder={needOptions.length ? 'Выберите из списка' : 'Все нужды закрыты'}
                  disabled={!needOptions.length}
                />
              )}
            />
            <Controller
              control={form.control}
              name="quantity"
              render={({ field, fieldState }) => (
                <NumberInput
                  label="Количество"
                  value={field.value}
                  onChange={(v) => field.onChange(Number(v) || 1)}
                  error={fieldState.error?.message}
                  min={1}
                />
              )}
            />
            <Controller
              control={form.control}
              name="comment"
              render={({ field, fieldState }) => (
                <TextInput label="Комментарий" value={field.value ?? ''} onChange={field.onChange} error={fieldState.error?.message} />
              )}
            />
            <Button type="submit" loading={pledgeMutation.isPending} disabled={!needOptions.length}>
              Отправить
            </Button>
          </Stack>
        </Card>
      )}

      {hasInKind && needs.length > 0 && (
        <Card withBorder>
          <Text fw={600} mb="sm">Список нужд</Text>
          <Stack gap="xs">
            {needs.map((need) => (
              <Text key={need.id} size="sm">
                {need.name}: {need.currentQuantity} / {need.requiredQuantity}
              </Text>
            ))}
          </Stack>
        </Card>
      )}

      {hasInKind && !needs.length && (
        <Card withBorder>
          <Text c="dimmed">Вещевые нужды для этой кампании пока не добавлены.</Text>
        </Card>
      )}

      {!canPledge && hasInKind && needs.length > 0 && (
        <Card withBorder>
          <Text c="dimmed">Чтобы оставить намерение помочь, войдите как волонтёр.</Text>
        </Card>
      )}
    </Stack>
  );
}
